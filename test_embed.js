import { GoogleGenAI } from '@google/genai';
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
async function run() {
  try {
    await ai.models.embedContent({
      model: 'gemini-embedding-2',
      contents: '',
    });
  } catch(e) {
    console.error(e.message);
  }
}
run();
