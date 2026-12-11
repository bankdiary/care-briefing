import 'dotenv/config';
import express, { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const IS_PRODUCTION = process.env.NODE_ENV === 'production';

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
  'application/pdf',
]);

const MAX_FILES = 10;
const MAX_TOTAL_BASE64_BYTES = 28 * 1024 * 1024; // ~21MB binary

const SYSTEM_INSTRUCTION = `당신은 대한민국의 병원 진료비 세부내역서, 진료비 계산서·영수증, 진단서, 소견서, 입퇴원확인서를 정확하게 판독하여 환자와 보험 설계사에게 알기 쉬운 한국어로 브리핑해 주는 의료·보험 서류 분석 전문가입니다.

중요 원칙:
1. 개인정보 비식별화(필수): 환자의 이름, 주민등록번호, 생년월일, 주소, 연락처, 환자등록번호, 병원 이름(고유명칭)은 결과의 어느 필드에도 절대 포함하지 마세요. 병원 종별(의원, 병원, 종합병원, 상급종합병원)만 표기하세요.
2. 금액 정확성:
   - 모든 금액은 대한민국 원(KRW) 정수(원 단위)로 정확히 기재하세요. (예: 1,236만 원 -> 12360000, 98만 2,340원 -> 982340)
   - 진료비 계산서·영수증이나 세부내역서의 '진료비 총액', '공단부담금(건강보험이 낸 돈)', '급여 본인부담금(일부본인부담+전액본인부담 중 급여)', '비급여(선택진료료+선택진료외)'를 정확히 구분하세요.
   - 만약 세부내역서만 있고 영수증 합계가 일부 누락된 경우, 세부 항목의 급여/비급여 합계를 기준으로 정확히 합산하세요.
   - patientTotalPaid는 반드시 coveredSelfPay + uncoveredSelfPay와 일치하거나 영수증상의 '환자부담총액(납부할 금액)'과 맞춰 계산하세요.
   - majorUncoveredCost에는 3대 비급여(비급여 도수치료·체외충격파·증식치료, 비급여 MRI/MRA, 비급여 주사료)에 해당하는 비급여 금액 합계를 넣으세요(없으면 0).
3. 쉬운 한국어 설명:
   - 질병명(diagnoses)에는 KCD 상병코드(예: I63.5, S83.5 등)와 함께 비전공자도 한눈에 이해하는 1~2문장 설명을 작성하세요.
   - 수술·시술(procedures)에는 수가/행위 코드(예: M6640 등, 서류에 보이면 기재하고 없으면 빈 문자열)와 함께 어떤 방식의 치료인지 쉬운 설명을 작성하세요. 수술이나 시술이 없는 단순 입원·통원이라면 빈 배열([])을 반환하세요.
   - 눈에 띄는 치료·검사(notableItems)에는 MRI, CT, 중환자실, 재활치료, 고가 주사, 조직검사, 도수치료 등 핵심 항목 2~4개를 뽑아 쉬운 설명과 함께 넣으세요.
4. 실손 및 추가 확인 보험(insuranceChecklist):
   - 서류에 나타난 상병코드(예: I63, C코드, I21 등), 수술·시술(혈전제거술, 관혈적 수술, 내시경, 용종절제 등), 입원 일수, 골절·재해 여부를 바탕으로 설계사 또는 본인이 반드시 체크해야 할 담보 2~4개를 구체적으로 제안하세요.
   - 예: 뇌경색(I63)이면 '뇌출혈 진단비만으로는 안 되고 뇌혈관·뇌졸중 진단비 확인 필요', 용종절제면 '질병수술비(1~5종) 및 용종 코드(D12 vs K63) 확인', 입원이 있으면 '실손 및 입원일당 확인'.
5. 5세대 실손 중증 판정(isSevereFor5thGen):
   - 암, 뇌혈관질환, 심장질환, 중증외상/화상, 희귀난치성질환, 산정특례 대상 또는 상급종합병원/종합병원 중환자실·고난도 시술 입원에 해당하면 true, 일반 감기·단순 통원·도수치료 등 비중증 질환이면 false로 설정하세요.
6. 서류에서 날짜(periodStart, periodEnd)가 확인되면 반드시 "YYYY.MM.DD" 형식으로 표기하세요. 당일 진료(통원)라면 periodStart와 periodEnd를 동일하게 넣으세요. 확인 불가 시 오늘 날짜가 아닌 서류상 가장 가까운 날짜 또는 빈 문자열 대신 추정 가능한 날짜를 넣으세요.`;

const responseSchema = {
  type: Type.OBJECT,
  properties: {
    summaryHeadline: {
      type: Type.STRING,
      description:
        '환자의 질병, 병원 종별, 입원/통원 일수, 주요 시술·치료, 총 병원비와 환자 부담금을 한 문장으로 요약한 제목 (예: 뇌경색으로 종합병원에 14일 입원해 막힌 뇌혈관을 뚫는 혈전제거술을 받았고, 병원비는 총 1,236만 원 중 환자가 약 98만 원을 냈습니다.)',
    },
    careType: {
      type: Type.STRING,
      enum: ['inpatient', 'outpatient'],
      description: '입원이면 inpatient, 외래/통원이면 outpatient',
    },
    careDays: {
      type: Type.INTEGER,
      description: '입원 일수 또는 통원 일수 (최소 1)',
    },
    periodStart: {
      type: Type.STRING,
      description: '진료 시작일 또는 입원일 (YYYY.MM.DD 형식)',
    },
    periodEnd: {
      type: Type.STRING,
      description: '진료 종료일 또는 퇴원일 (YYYY.MM.DD 형식)',
    },
    hospitalTier: {
      type: Type.STRING,
      enum: ['clinic', 'hospital', 'general', 'tertiary'],
      description: '의원(clinic), 병원(hospital), 종합병원(general), 상급종합병원(tertiary)',
    },
    hospitalTierLabel: {
      type: Type.STRING,
      description: '의원, 병원, 종합병원, 상급종합병원 중 하나',
    },
    department: {
      type: Type.STRING,
      description: '진료과명 (예: 신경과, 정형외과, 내과)',
    },
    diagnoses: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING, description: '한글 상병명' },
          code: { type: Type.STRING, description: 'KCD 상병코드 (없으면 빈 문자열)' },
          explanation: { type: Type.STRING, description: '쉬운 한국어 질병 설명 (1~2문장)' },
        },
        required: ['name', 'code', 'explanation'],
      },
    },
    procedures: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING, description: '수술 또는 시술명' },
          code: { type: Type.STRING, description: '수가/행위 코드 (없으면 빈 문자열)' },
          explanation: { type: Type.STRING, description: '쉬운 한국어 수술·시술 설명' },
        },
        required: ['name', 'code', 'explanation'],
      },
    },
    notableItems: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING, description: '눈에 띄는 검사·치료·병실 항목명' },
          detail: { type: Type.STRING, description: '항목에 대한 짧은 설명' },
        },
        required: ['title', 'detail'],
      },
    },
    costs: {
      type: Type.OBJECT,
      properties: {
        totalCost: { type: Type.INTEGER, description: '병원비 총액 (원)' },
        insurancePaid: { type: Type.INTEGER, description: '건강보험 공단부담금 (원)' },
        coveredSelfPay: { type: Type.INTEGER, description: '급여 본인부담금 (원)' },
        uncoveredSelfPay: { type: Type.INTEGER, description: '비급여 금액 (원)' },
        patientTotalPaid: { type: Type.INTEGER, description: '환자가 낸 돈 합계 (원)' },
        majorUncoveredCost: {
          type: Type.INTEGER,
          description: '3대 비급여(도수치료, 비급여 MRI, 비급여 주사) 추정 합계 (원)',
        },
      },
      required: [
        'totalCost',
        'insurancePaid',
        'coveredSelfPay',
        'uncoveredSelfPay',
        'patientTotalPaid',
        'majorUncoveredCost',
      ],
    },
    doctorOpinion: {
      type: Type.STRING,
      description: '진단서·소견서상 향후 치료 의견이나 주의사항 요약 (없으면 빈 문자열)',
    },
    isSevereFor5thGen: {
      type: Type.BOOLEAN,
      description: '5세대 실손 기준 중증질환/중증입원 해당 여부',
    },
    insuranceChecklist: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING, description: '확인해야 할 보험 담보명' },
          description: { type: Type.STRING, description: '구체적인 확인 포인트와 이유 (1~2문장)' },
          category: {
            type: Type.STRING,
            enum: ['diagnosis', 'surgery', 'indemnity', 'disability', 'other'],
          },
        },
        required: ['title', 'description', 'category'],
      },
    },
  },
  required: [
    'summaryHeadline',
    'careType',
    'careDays',
    'periodStart',
    'periodEnd',
    'hospitalTier',
    'hospitalTierLabel',
    'department',
    'diagnoses',
    'procedures',
    'notableItems',
    'costs',
    'doctorOpinion',
    'isSevereFor5thGen',
    'insuranceChecklist',
  ],
};

function sanitizeNonNegativeInt(val: unknown): number {
  const num = Number(val);
  if (!Number.isFinite(num) || num < 0) return 0;
  return Math.round(num);
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '32mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.post('/api/analyze', async (req: Request, res: Response) => {
    try {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        return res.status(500).json({
          error:
            '서버에 Gemini API 키가 설정되지 않았습니다. Settings > Secrets 패널에서 GEMINI_API_KEY를 확인해 주세요.',
        });
      }

      const body = req.body as {
        files?: Array<{ mimeType?: string; data?: string; name?: string }>;
      };

      if (!body || !Array.isArray(body.files) || body.files.length === 0) {
        return res.status(400).json({
          error: '분석할 진료 서류 파일(사진 또는 PDF)을 1개 이상 올려주세요.',
        });
      }

      if (body.files.length > MAX_FILES) {
        return res.status(400).json({
          error: `한 번에 최대 ${MAX_FILES}장까지 업로드할 수 있습니다.`,
        });
      }

      let totalBytes = 0;
      const fileParts: Array<{ inlineData: { mimeType: string; data: string } }> = [];

      for (const file of body.files) {
        if (!file || typeof file.mimeType !== 'string' || typeof file.data !== 'string') {
          return res.status(400).json({ error: '잘못된 파일 형식입니다.' });
        }

        const normalizedMime = file.mimeType.toLowerCase() === 'image/jpg' ? 'image/jpeg' : file.mimeType.toLowerCase();
        if (!ALLOWED_MIME_TYPES.has(normalizedMime)) {
          return res.status(400).json({
            error: `지원하지 않는 파일 형식입니다(${file.mimeType}). JPG, PNG, WEBP, HEIC 또는 PDF 파일을 올려주세요.`,
          });
        }

        const cleanBase64 = file.data.replace(/^data:[^;]+;base64,/, '').trim();
        if (!cleanBase64) {
          return res.status(400).json({ error: '비어 있는 파일이 포함되어 있습니다.' });
        }

        totalBytes += cleanBase64.length;
        if (totalBytes > MAX_TOTAL_BASE64_BYTES) {
          return res.status(400).json({
            error: '전체 파일 용량이 너무 큽니다. 20MB 이하로 나누어 올려주세요.',
          });
        }

        fileParts.push({
          inlineData: {
            mimeType: normalizedMime,
            data: cleanBase64,
          },
        });
      }

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const promptPart = {
        text: `첨부된 병원 서류(진단서, 진료비 세부내역서, 영수증 등 ${fileParts.length}개 파일)를 종합적으로 판독해 주세요.
- 여러 장의 서류가 한 환자의 동일 진료 건에 관한 것이라면 정보를 합쳐서 정리하세요(예: 진단서에서 상병명·의사 소견 추출 + 영수증/세부내역서에서 금액·치료항목 추출).
- 환자의 실명, 주민번호, 주소, 연락처, 병원명, 등록번호 등 개인정보는 절대 출력하지 마세요.
- 금액은 원 단위로 정확히 계산하고, 누락되거나 불명확한 항목이 있다면 서류 내 다른 합계 항목으로 역산해 논리적으로 일치하게 맞추세요.`,
      };

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: {
          parts: [...fileParts, promptPart],
        },
        config: {
          systemInstruction: SYSTEM_INSTRUCTION,
          responseMimeType: 'application/json',
          responseSchema,
        },
      });

      const rawText = response.text?.trim();
      if (!rawText) {
        return res.status(502).json({
          error: '서류에서 내용을 읽지 못했습니다. 글자가 선명하게 보이는 사진이나 PDF로 다시 시도해 주세요.',
        });
      }

      const parsed = JSON.parse(rawText);

      const coveredSelfPay = sanitizeNonNegativeInt(parsed?.costs?.coveredSelfPay);
      const uncoveredSelfPay = sanitizeNonNegativeInt(parsed?.costs?.uncoveredSelfPay);
      let patientTotalPaid = sanitizeNonNegativeInt(parsed?.costs?.patientTotalPaid);
      if (patientTotalPaid === 0 && (coveredSelfPay > 0 || uncoveredSelfPay > 0)) {
        patientTotalPaid = coveredSelfPay + uncoveredSelfPay;
      }
      const insurancePaid = sanitizeNonNegativeInt(parsed?.costs?.insurancePaid);
      let totalCost = sanitizeNonNegativeInt(parsed?.costs?.totalCost);
      if (totalCost === 0 && (insurancePaid > 0 || patientTotalPaid > 0)) {
        totalCost = insurancePaid + patientTotalPaid;
      }

      const normalized = {
        isSample: false,
        summaryHeadline: String(parsed.summaryHeadline || '진료 서류 분석 결과입니다.'),
        careType: parsed.careType === 'outpatient' ? 'outpatient' : 'inpatient',
        careDays: Math.max(1, sanitizeNonNegativeInt(parsed.careDays) || 1),
        periodStart: String(parsed.periodStart || ''),
        periodEnd: String(parsed.periodEnd || parsed.periodStart || ''),
        hospitalTier: ['clinic', 'hospital', 'general', 'tertiary'].includes(parsed.hospitalTier)
          ? parsed.hospitalTier
          : 'general',
        hospitalTierLabel: String(parsed.hospitalTierLabel || '병원'),
        department: String(parsed.department || '진료과 미상'),
        diagnoses: Array.isArray(parsed.diagnoses) ? parsed.diagnoses : [],
        procedures: Array.isArray(parsed.procedures) ? parsed.procedures : [],
        notableItems: Array.isArray(parsed.notableItems) ? parsed.notableItems : [],
        costs: {
          totalCost,
          insurancePaid,
          coveredSelfPay,
          uncoveredSelfPay,
          patientTotalPaid,
          majorUncoveredCost: sanitizeNonNegativeInt(parsed?.costs?.majorUncoveredCost),
        },
        doctorOpinion: String(parsed.doctorOpinion || ''),
        isSevereFor5thGen: Boolean(parsed.isSevereFor5thGen),
        insuranceChecklist: Array.isArray(parsed.insuranceChecklist) ? parsed.insuranceChecklist : [],
      };

      return res.json(normalized);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      console.error('Analyze error:', message);

      if (message.includes('API_KEY_INVALID') || message.includes('PERMISSION_DENIED') || message.includes('403')) {
        return res.status(403).json({
          error: 'API 키 인증에 실패했습니다. Settings > Secrets 패널에서 GEMINI_API_KEY를 확인해 주세요.',
        });
      }
      if (message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) {
        return res.status(429).json({
          error: '요청 한도를 초과했습니다. 잠시 후 다시 시도해 주세요.',
        });
      }

      return res.status(500).json({
        error: '서류를 분석하는 중 문제가 발생했습니다. 파일이 선명한지 확인 후 다시 시도해 주세요.',
      });
    }
  });

  if (!IS_PRODUCTION) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
