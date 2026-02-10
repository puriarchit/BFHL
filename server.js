import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;
const CHITKARA_EMAIL = process.env.CHITKARA_EMAIL ;

app.use(cors());
app.use(express.json({ limit: '10kb' }));

app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} - ${req.method} ${req.path}`);
  next();
});

// Helper Functions
function isPrime(num) {
  if (num <= 1) return false;
  if (num === 2) return true;
  if (num % 2 === 0) return false;
  for (let i = 3; i * i <= num; i += 2) {
    if (num % i === 0) return false;
  }
  return true;
}

function generateFibonacci(n) {
  if (typeof n !== 'number' || n < 0) return [];
  if (n === 0) return [0];
  const fib = [0, 1];
  for (let i = 2; i < n; i++) {
    fib.push(fib[i - 1] + fib[i - 2]);
  }
  return fib.slice(0, n);
}

function filterPrimes(arr) {
  if (!Array.isArray(arr)) return [];
  return arr.filter(num => isPrime(Number(num)));
}

function gcd(a, b) {
  a = Math.abs(a);
  b = Math.abs(b);
  while (b !== 0) {
    const temp = b;
    b = a % b;
    a = temp;
  }
  return a;
}

function lcm(a, b) {
  return Math.abs(a * b) / gcd(a, b);
}

function calculateHCF(arr) {
  if (!Array.isArray(arr) || arr.length === 0) return null;
  return arr.reduce((acc, val) => gcd(acc, Number(val)));
}

function calculateLCM(arr) {
  if (!Array.isArray(arr) || arr.length === 0) return null;
  return arr.reduce((acc, val) => lcm(acc, Number(val)));
}

async function callGeminiAI(question) {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      console.warn('Gemini API key not configured');
      return 'unavailable';
    }

    const response = await fetch(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-pro:generateContent',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                {
                  text: `Answer this question with exactly ONE word only. Question: ${question}`,
                },
              ],
            },
          ],
        }),
      }
    );

    if (!response.ok) {
      console.error('Gemini API error:', response.status);
      return 'error';
    }

    const data = await response.json();
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || 'unknown';
    const words = text.trim().split(/\s+/);
    return words[0].toLowerCase();
  } catch (error) {
    console.error('AI API call failed:', error.message);
    return 'error';
  }
}

function validateBFHLPayload(body) {
  const allowedKeys = ['fibonacci', 'prime', 'lcm', 'hcf', 'AI'];
  const providedKeys = Object.keys(body);

  const bfhlKeys = providedKeys.filter(key => allowedKeys.includes(key));
  
  if (bfhlKeys.length !== 1) {
    return {
      valid: false,
      error: 'Exactly one of [fibonacci, prime, lcm, hcf, AI] must be provided',
      code: 'INVALID_REQUEST',
    };
  }

  const key = bfhlKeys[0];
  const value = body[key];

  if (key === 'fibonacci') {
    if (typeof value !== 'number' || value < 0 || !Number.isInteger(value)) {
      return {
        valid: false,
        error: 'fibonacci must be a non-negative integer',
        code: 'INVALID_INPUT',
      };
    }
    if (value > 1000) {
      return {
        valid: false,
        error: 'fibonacci value too large (max 1000)',
        code: 'INPUT_OUT_OF_RANGE',
      };
    }
  }

  if (key === 'prime') {
    if (!Array.isArray(value)) {
      return {
        valid: false,
        error: 'prime must be an array',
        code: 'INVALID_INPUT',
      };
    }
    if (value.length === 0 || value.length > 100) {
      return {
        valid: false,
        error: 'prime array must contain 1-100 elements',
        code: 'INVALID_INPUT',
      };
    }
    if (!value.every(v => Number.isInteger(Number(v)))) {
      return {
        valid: false,
        error: 'prime array must contain only integers',
        code: 'INVALID_INPUT',
      };
    }
  }

  if (key === 'lcm') {
    if (!Array.isArray(value)) {
      return {
        valid: false,
        error: 'lcm must be an array',
        code: 'INVALID_INPUT',
      };
    }
    if (value.length === 0 || value.length > 100) {
      return {
        valid: false,
        error: 'lcm array must contain 1-100 elements',
        code: 'INVALID_INPUT',
      };
    }
    if (!value.every(v => {
      const num = Number(v);
      return Number.isInteger(num) && num > 0;
    })) {
      return {
        valid: false,
        error: 'lcm array must contain only positive integers',
        code: 'INVALID_INPUT',
      };
    }
  }

  if (key === 'hcf') {
    if (!Array.isArray(value)) {
      return {
        valid: false,
        error: 'hcf must be an array',
        code: 'INVALID_INPUT',
      };
    }
    if (value.length === 0 || value.length > 100) {
      return {
        valid: false,
        error: 'hcf array must contain 1-100 elements',
        code: 'INVALID_INPUT',
      };
    }
    if (!value.every(v => {
      const num = Number(v);
      return Number.isInteger(num) && num > 0;
    })) {
      return {
        valid: false,
        error: 'hcf array must contain only positive integers',
        code: 'INVALID_INPUT',
      };
    }
  }

  if (key === 'AI') {
    if (typeof value !== 'string' || value.trim().length === 0) {
      return {
        valid: false,
        error: 'AI must be a non-empty string',
        code: 'INVALID_INPUT',
      };
    }
    if (value.length > 500) {
      return {
        valid: false,
        error: 'AI question too long (max 500 characters)',
        code: 'INPUT_OUT_OF_RANGE',
      };
    }
  }

  return { valid: true };
}

// Routes

app.get('/health', (req, res) => {
  res.status(200).json({
    is_success: true,
    official_email: CHITKARA_EMAIL,
  });
});

app.post('/bfhl', async (req, res) => {
  try {
    const validation = validateBFHLPayload(req.body);

    if (!validation.valid) {
      return res.status(400).json({
        is_success: false,
        official_email: CHITKARA_EMAIL,
        error: validation.error,
        error_code: validation.code,
      });
    }

    let responseData;

    if (req.body.fibonacci !== undefined) {
      responseData = generateFibonacci(req.body.fibonacci);
    } else if (req.body.prime !== undefined) {
      responseData = filterPrimes(req.body.prime);
    } else if (req.body.lcm !== undefined) {
      responseData = calculateLCM(req.body.lcm);
    } else if (req.body.hcf !== undefined) {
      responseData = calculateHCF(req.body.hcf);
    } else if (req.body.AI !== undefined) {
      responseData = await callGeminiAI(req.body.AI);
    }

    res.status(200).json({
      is_success: true,
      official_email: CHITKARA_EMAIL,
      data: responseData,
    });
  } catch (error) {
    console.error('Error processing /bfhl request:', error);
    res.status(500).json({
      is_success: false,
      official_email: CHITKARA_EMAIL,
      error: 'Internal server error',
      error_code: 'SERVER_ERROR',
    });
  }
});

app.get('/', (req, res) => {
  res.status(200).json({
    message: 'BFHL API - Chitkara University 2026',
    version: '1.0.0',
    endpoints: {
      health: 'GET /health',
      bfhl: 'POST /bfhl',
    },
  });
});

app.use((req, res) => {
  res.status(404).json({
    is_success: false,
    official_email: CHITKARA_EMAIL,
    error: 'Endpoint not found',
    error_code: 'NOT_FOUND',
  });
});

app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({
    is_success: false,
    official_email: CHITKARA_EMAIL,
    error: 'Internal server error',
    error_code: 'SERVER_ERROR',
  });
});

app.listen(PORT, () => {
  console.log(`
╔════════════════════════════════════════╗
║   BFHL API Server Running              ║
║   Port: ${PORT}                            ║
║   Health: http://localhost:${PORT}/health ║
║   API: POST http://localhost:${PORT}/bfhl   ║
╚════════════════════════════════════════╝
  `);
  console.log(`Email configured: ${CHITKARA_EMAIL}`);
  console.log(`Gemini API Key: ${process.env.GEMINI_API_KEY ? 'Configured ✓' : 'Not configured ✗'}`);
});

export default app;
