import 'dotenv/config';
import express, { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODEL_NAME = 'gemini-4-hydrogen';

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw Object.assign(
      new Error('Gemini API key is not configured in Settings > Secrets.'),
      { statusCode: 500 }
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function callWithRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err: unknown) {
      lastError = err;
      const status = (err as { status?: number })?.status;
      if (status && status >= 400 && status < 500 && status !== 429) {
        throw err;
      }
      if (attempt < maxRetries) {
        const delayMs = 450 * Math.pow(2, attempt);
        await new Promise((resolve) => setTimeout(resolve, delayMs));
      }
    }
  }
  throw lastError;
}

function handleAiError(res: Response, err: unknown, fallbackMessage: string) {
  const errorObj = err as { status?: number; statusCode?: number; message?: string };
  const rawMessage = errorObj?.message || fallbackMessage;
  const status = errorObj?.statusCode || errorObj?.status || 500;

  let friendlyMessage = rawMessage;
  if (rawMessage.includes('API_KEY_INVALID') || status === 400) {
    friendlyMessage =
      'Invalid request or API key. Verify your Gemini API key in Settings > Secrets.';
  } else if (rawMessage.includes('PERMISSION_DENIED') || status === 403) {
    friendlyMessage =
      'Permission denied by Gemini API. Check your API key in Settings > Secrets.';
  } else if (rawMessage.includes('RESOURCE_EXHAUSTED') || status === 429) {
    friendlyMessage =
      'AI rate limit or quota reached. Please wait a moment and try again.';
  }

  console.error('[EcoTrack AI Error]', status, rawMessage);
  return res.status(status >= 400 && status < 600 ? status : 500).json({
    error: friendlyMessage,
  });
}

const app = express();
app.use(express.json({ limit: '15mb' }));

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok', service: 'EcoTrack API' });
});

// 1. AI Plastic & Packaging Scanner (Multimodal Image + Text)
app.post('/api/ai/scan-product', async (req: Request, res: Response) => {
  try {
    const { imageBase64, mimeType, description, vendorName } = req.body as {
      imageBase64?: string;
      mimeType?: string;
      description?: string;
      vendorName?: string;
    };

    const trimmedDesc = typeof description === 'string' ? description.trim() : '';
    const hasImage = typeof imageBase64 === 'string' && imageBase64.length > 20;

    if (!hasImage && trimmedDesc.length < 3) {
      return res.status(400).json({
        error: 'Provide either a packaging photo or a product description (at least 3 characters).',
      });
    }

    const ai = getAiClient();

    const parts: Array<
      | { inlineData: { mimeType: string; data: string } }
      | { text: string }
    > = [];

    if (hasImage) {
      const cleanBase64 = imageBase64!.includes(',')
        ? imageBase64!.split(',')[1]
        : imageBase64!;
      parts.push({
        inlineData: {
          mimeType: mimeType || 'image/jpeg',
          data: cleanBase64,
        },
      });
    }

    const promptText = `You are a campus sustainability material analyst evaluating foodservice and retail packaging for single-use plastic elimination.
Analyze the ${hasImage ? 'uploaded product image' : 'product description'}${
      trimmedDesc ? ` (Additional description: "${trimmedDesc}")` : ''
    }${vendorName ? ` for campus vendor "${vendorName}"` : ''}.

Campus single-use plastic rules:
- P-01: EPS #6 / Polystyrene foam is strictly banned (Non-Compliant).
- P-02: Single-use PP/PS plastic straws, stirrers, and cutlery are strictly banned (Non-Compliant).
- P-03: PET #1 / PS cold beverage cups and plastic dome lids are targeted for elimination (Non-Compliant unless reusable/plastic-free fiber).
- P-04: HDPE #2 and LDPE #4 carryout film bags are banned (Non-Compliant).
- P-05: Multi-layer #7 condiment pouches are transitioning out (Transitioning or Non-Compliant).
- Certified compostable molded fiber (sugarcane bagasse, wheat straw, FSC paper with seaweed/aqueous lining, birchwood, bamboo, or reusable stainless/glass) is Compliant.

Return accurate, realistic foodservice packaging analysis and 3 practical eco-friendly replacement options.`;

    parts.push({ text: promptText });

    const response = await callWithRetry(() =>
      ai.models.generateContent({
        model: MODEL_NAME,
        contents: { parts },
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              productName: { type: Type.STRING },
              detectedMaterial: { type: Type.STRING },
              resinCode: { type: Type.STRING },
              isSingleUsePlastic: { type: Type.BOOLEAN },
              complianceStatus: {
                type: Type.STRING,
                description: 'One of: Compliant, Transitioning, Non-Compliant',
              },
              confidence: { type: Type.INTEGER },
              policyAnalysis: { type: Type.STRING },
              estimatedPlasticGramsPerUnit: { type: Type.NUMBER },
              recommendations: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING },
                    material: { type: Type.STRING },
                    estimatedUnitCostUsd: { type: Type.NUMBER },
                    costDeltaNote: { type: Type.STRING },
                    certification: { type: Type.STRING },
                    environmentalBenefit: { type: Type.STRING },
                  },
                  required: [
                    'name',
                    'material',
                    'estimatedUnitCostUsd',
                    'costDeltaNote',
                    'certification',
                    'environmentalBenefit',
                  ],
                },
              },
            },
            required: [
              'productName',
              'detectedMaterial',
              'resinCode',
              'isSingleUsePlastic',
              'complianceStatus',
              'confidence',
              'policyAnalysis',
              'estimatedPlasticGramsPerUnit',
              'recommendations',
            ],
          },
        },
      })
    );

    const parsed = JSON.parse((response.text ?? '{}').trim());
    return res.json(parsed);
  } catch (err) {
    return handleAiError(res, err, 'Failed to analyze product with Gemini AI.');
  }
});

// 2. AI Inventory Waste & Plastic Risk Audit
app.post('/api/ai/analyze-inventory', async (req: Request, res: Response) => {
  try {
    const { scopeLabel, items } = req.body as {
      scopeLabel?: string;
      items?: Array<{
        name: string;
        category: string;
        material: string;
        resinCode: string;
        monthlyUnits: number;
        unitWeightGrams: number;
        unitCostUsd: number;
        complianceStatus: string;
      }>;
    };

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({
        error: 'Inventory list cannot be empty for AI analysis.',
      });
    }

    const ai = getAiClient();
    const compactInventory = items.slice(0, 30).map((it) => ({
      name: it.name,
      category: it.category,
      material: it.material,
      resinCode: it.resinCode,
      monthlyUnits: it.monthlyUnits,
      monthlyKg: Number(((it.monthlyUnits * it.unitWeightGrams) / 1000).toFixed(1)),
      unitCostUsd: it.unitCostUsd,
      status: it.complianceStatus,
    }));

    const response = await callWithRetry(() =>
      ai.models.generateContent({
        model: MODEL_NAME,
        contents: `Audit the following campus foodservice inventory for "${
          scopeLabel || 'All Campus Vendors'
        }" to eliminate single-use plastics.
Inventory items JSON:
${JSON.stringify(compactInventory, null, 2)}

Identify the highest-mass plastic waste drivers, hidden compliance risks (e.g. EPS #6, black PP #5, PET #1 cups, PVC wrap), quick operational wins, and realistic monthly plastic kg reduction if replaced.`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              overallSummary: { type: Type.STRING },
              priorityRisks: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    itemName: { type: Type.STRING },
                    issue: { type: Type.STRING },
                    severity: {
                      type: Type.STRING,
                      description: 'High, Medium, or Low',
                    },
                    recommendedAction: { type: Type.STRING },
                  },
                  required: ['itemName', 'issue', 'severity', 'recommendedAction'],
                },
              },
              quickWins: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              projectedMonthlyPlasticReductionKg: { type: Type.NUMBER },
              projectedAnnualCostNote: { type: Type.STRING },
            },
            required: [
              'overallSummary',
              'priorityRisks',
              'quickWins',
              'projectedMonthlyPlasticReductionKg',
              'projectedAnnualCostNote',
            ],
          },
        },
      })
    );

    const parsed = JSON.parse((response.text ?? '{}').trim());
    return res.json(parsed);
  } catch (err) {
    return handleAiError(res, err, 'Failed to run inventory audit.');
  }
});

// 3. AI Compliance Checker
app.post('/api/ai/check-compliance', async (req: Request, res: Response) => {
  try {
    const { itemName, material, resinCode, category, vendorName, usageContext } =
      req.body as {
        itemName?: string;
        material?: string;
        resinCode?: string;
        category?: string;
        vendorName?: string;
        usageContext?: string;
      };

    if (!itemName?.trim() || !material?.trim()) {
      return res.status(400).json({
        error: 'Product name and material specification are required for compliance verification.',
      });
    }

    const ai = getAiClient();

    const response = await callWithRetry(() =>
      ai.models.generateContent({
        model: MODEL_NAME,
        contents: `Verify compliance against Campus Single-Use Plastic Elimination Directives:
- P-01: Zero EPS #6 / Polystyrene foam (Effective 2026-09-01, Mandatory Ban)
- P-02: Zero single-use plastic straws, stirrers, cutlery (Effective 2026-10-15, Mandatory Ban)
- P-03: Cold beverage PET #1 / PS cup & plastic lid phase-out (Effective 2027-01-01, Phase-Out Target)
- P-04: Zero HDPE #2 / LDPE #4 film carryout bags (Effective 2026-11-01, Mandatory Ban)
- P-05: Bulk condiment dispensing replacing #7 foil sachets (Effective 2027-02-01, Phase-Out Target)

Item Under Review:
- Name: ${itemName.trim()}
- Category: ${category || 'General Packaging'}
- Material: ${material.trim()}
- Resin/Certification Code: ${resinCode || 'Unspecified'}
- Vendor: ${vendorName || 'Campus Vendor'}
- Context: ${usageContext || 'Standard campus foodservice operation'}`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              status: {
                type: Type.STRING,
                description: 'Compliant, Transitioning, or Non-Compliant',
              },
              violatedPolicies: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              passedPolicies: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              remediationSteps: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              deadlineGuidance: { type: Type.STRING },
            },
            required: [
              'status',
              'violatedPolicies',
              'passedPolicies',
              'remediationSteps',
              'deadlineGuidance',
            ],
          },
        },
      })
    );

    const parsed = JSON.parse((response.text ?? '{}').trim());
    return res.json(parsed);
  } catch (err) {
    return handleAiError(res, err, 'Failed to check policy compliance.');
  }
});

// 4. AI Sustainable Alternatives Recommender
app.post('/api/ai/recommend-alternatives', async (req: Request, res: Response) => {
  try {
    const { itemName, currentMaterial, monthlyUnits, currentUnitCost, budgetPriority } =
      req.body as {
        itemName?: string;
        currentMaterial?: string;
        monthlyUnits?: number;
        currentUnitCost?: number;
        budgetPriority?: string;
      };

    if (!itemName?.trim() || !currentMaterial?.trim()) {
      return res.status(400).json({
        error: 'Item name and current material are required to generate alternatives.',
      });
    }

    const units = Number(monthlyUnits) > 0 ? Number(monthlyUnits) : 5000;
    const unitCost = Number(currentUnitCost) >= 0 ? Number(currentUnitCost) : 0.08;

    const ai = getAiClient();

    const response = await callWithRetry(() =>
      ai.models.generateContent({
        model: MODEL_NAME,
        contents: `Recommend 3 practical, commercial-grade sustainable campus alternatives for:
- Current Product: ${itemName.trim()}
- Current Material: ${currentMaterial.trim()}
- Monthly Campus Volume: ${units} units/month
- Current Unit Cost: $${unitCost.toFixed(3)}/unit
- Priority: ${budgetPriority || 'Balanced cost and zero-plastic impact'}

Provide realistic unit pricing, certification (e.g., BPI, FSC, NSF Reusable, TUV Home Compost), monthly cost delta in USD, monthly plastic weight eliminated in kg, and transition timeline.`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              analysisSummary: { type: Type.STRING },
              alternatives: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING },
                    material: { type: Type.STRING },
                    certification: { type: Type.STRING },
                    estimatedUnitCostUsd: { type: Type.NUMBER },
                    monthlyCostDifferenceUsd: { type: Type.NUMBER },
                    monthlyPlasticEliminatedKg: { type: Type.NUMBER },
                    transitionTimeline: { type: Type.STRING },
                    rationale: { type: Type.STRING },
                  },
                  required: [
                    'name',
                    'material',
                    'certification',
                    'estimatedUnitCostUsd',
                    'monthlyCostDifferenceUsd',
                    'monthlyPlasticEliminatedKg',
                    'transitionTimeline',
                    'rationale',
                  ],
                },
              },
            },
            required: ['analysisSummary', 'alternatives'],
          },
        },
      })
    );

    const parsed = JSON.parse((response.text ?? '{}').trim());
    return res.json(parsed);
  } catch (err) {
    return handleAiError(res, err, 'Failed to recommend sustainable alternatives.');
  }
});

// 5. AI Sustainability Brief & Analytics Report Generator
app.post('/api/ai/generate-report', async (req: Request, res: Response) => {
  try {
    const { timeframe, focusArea, metrics } = req.body as {
      timeframe?: string;
      focusArea?: string;
      metrics?: Record<string, unknown>;
    };

    const ai = getAiClient();

    const response = await callWithRetry(() =>
      ai.models.generateContent({
        model: MODEL_NAME,
        contents: `Generate an executive campus sustainability brief for EcoTrack.
Timeframe: ${timeframe || 'Q4 2026'}
Focus Area: ${focusArea || 'Campus-Wide Single-Use Plastic Elimination'}
Live Campus Metrics:
${JSON.stringify(metrics || {}, null, 2)}

Keep prose concise, quantitative, and directly grounded in the provided metrics.`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              executiveSummary: { type: Type.STRING },
              keyAchievements: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              criticalBottlenecks: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              nextQuarterTargets: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
            },
            required: [
              'executiveSummary',
              'keyAchievements',
              'criticalBottlenecks',
              'nextQuarterTargets',
            ],
          },
        },
      })
    );

    const parsed = JSON.parse((response.text ?? '{}').trim());
    return res.json(parsed);
  } catch (err) {
    return handleAiError(res, err, 'Failed to generate sustainability report.');
  }
});

// 6. AI Sustainability Assistant Chat
app.post('/api/ai/assistant', async (req: Request, res: Response) => {
  try {
    const { message, history, campusContext } = req.body as {
      message?: string;
      history?: Array<{ role: 'user' | 'model'; text: string }>;
      campusContext?: string;
    };

    if (!message || message.trim().length < 2) {
      return res.status(400).json({
        error: 'Please enter a question (at least 2 characters).',
      });
    }

    const ai = getAiClient();

    const conversationLines = Array.isArray(history)
      ? history
          .slice(-8)
          .map((m) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.text}`)
          .join('\n')
      : '';

    const prompt = `${
      conversationLines ? `Previous conversation:\n${conversationLines}\n\n` : ''
    }User question: ${message.trim()}`;

    const response = await callWithRetry(() =>
      ai.models.generateContent({
        model: MODEL_NAME,
        contents: prompt,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction: `You are the EcoTrack Campus Sustainability Assistant helping university administrators, campus vendors, students, and sustainability officers eliminate single-use plastics.
Be concise, practical, accurate, and grounded in campus waste management best practices (resin identification #1-#7, BPI compostables, bagasse, seaweed-coated paper, stainless reusable programs, and campus directives P-01 through P-05).
${campusContext ? `Live campus snapshot:\n${campusContext}` : ''}`,
        },
      })
    );

    return res.json({
      reply:
        response.text?.trim() ||
        'I could not generate an answer for that question. Please try rephrasing.',
    });
  } catch (err) {
    return handleAiError(res, err, 'AI Sustainability Assistant failed to respond.');
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`EcoTrack server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start EcoTrack server:', err);
  process.exit(1);
});
