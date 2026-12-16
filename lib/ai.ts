import Anthropic from '@anthropic-ai/sdk';
import { Question, QuestionResult, GrammaticalError, Correction } from './db';

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY!,
});

interface GradingPromptInput {
  questionPaperText: string;
  questions: Question[];
  answerSheetText: string;
}

function buildGradingPrompt(input: GradingPromptInput): string {
  const { questionPaperText, questions, answerSheetText } = input;

  const questionsFormatted = questions.map(q =>
    `Q${q.number}: ${q.text} (${q.marks} marks)`
  ).join('\n');

  return `You are an expert academic evaluator. Grade the student's answer sheet based on the question paper.

QUESTION PAPER:
${questionPaperText}

QUESTIONS WITH MARKS:
${questionsFormatted}

STUDENT'S ANSWER SHEET:
${answerSheetText}

GRADING INSTRUCTIONS:
1. For EACH question, read the student's answer carefully
2. Compare with the expected answer/key concepts from the question paper
3. Allocate marks based on correctness, completeness, and accuracy
4. Identify grammatical errors (spelling, grammar, punctuation, capitalization, sentence structure)
5. Identify content errors (missing points, incorrect facts, incomplete answers)
6. Provide the correct/expected answer for each question
7. Be fair but rigorous - partial credit for partially correct answers

OUTPUT FORMAT (JSON only, no extra text):
{
  "questionResults": [
    {
      "questionNumber": "1",
      "questionText": "Question text here",
      "marksAllocated": 5,
      "maxMarks": 10,
      "studentAnswer": "Student's actual answer text",
      "expectedAnswer": "Expected/model answer",
      "isCorrect": false,
      "grammaticalErrors": [
        {
          "type": "spelling|grammar|punctuation|capitalization|sentence_structure",
          "originalText": "incorrect text",
          "correctedText": "corrected text",
          "explanation": "Explanation of error",
          "position": { "start": 10, "end": 20 }
        }
      ],
      "feedback": "Detailed feedback on the answer",
      "corrections": [
        {
          "type": "missing_point|incorrect_fact|incomplete_answer|extra_info",
          "description": "What was wrong/missing",
          "correctAnswer": "The correct information"
        }
      ]
    }
  ]
}

IMPORTANT:
- Return ONLY valid JSON
- Marks allocated must be between 0 and maxMarks
- Include ALL questions from the question paper
- Be specific with grammatical errors - quote exact text
- For correct answers, still provide expectedAnswer and note "No errors found"`;
}

export async function gradeAnswerSheet(
  questionPaperText: string,
  questions: Question[],
  answerSheetText: string
): Promise<QuestionResult[]> {
  const prompt = buildGradingPrompt({ questionPaperText, questions, answerSheetText });

  const response = await anthropic.messages.create({
    model: 'claude-3-5-sonnet-20241022',
    maxTokens: 8192,
    temperature: 0.1,
    messages: [{ role: 'user', content: prompt }],
  });

  const content = response.content[0];
  if (content.type !== 'text') {
    throw new Error('Unexpected response type from AI');
  }

  try {
    const parsed = JSON.parse(content.text);
    return parsed.questionResults;
  } catch (e) {
    console.error('Failed to parse AI response:', content.text);
    throw new Error('Failed to parse grading results');
  }
}

export async function extractQuestionsFromPaper(text: string): Promise<Question[]> {
  const prompt = `Extract all questions from this question paper text. For each question, identify:
1. Question number (e.g., "1", "2a", "3.b")
2. Full question text
3. Marks allocated (look for patterns like "[5 marks]", "(10)", "5 marks", etc.)

Question paper text:
${text}

Return ONLY valid JSON array:
[
  {
    "number": "1",
    "text": "Full question text here",
    "marks": 5
  }
]

If marks not explicitly stated, estimate based on question complexity (default 5).`;

  const response = await anthropic.messages.create({
    model: 'claude-3-5-sonnet-20241022',
    maxTokens: 4096,
    temperature: 0.1,
    messages: [{ role: 'user', content: prompt }],
  });

  const content = response.content[0];
  if (content.type !== 'text') {
    throw new Error('Unexpected response type from AI');
  }

  try {
    return JSON.parse(content.text);
  } catch (e) {
    console.error('Failed to parse questions:', content.text);
    // Fallback: simple regex extraction
    return fallbackExtractQuestions(text);
  }
}

function fallbackExtractQuestions(text: string): Question[] {
  const questions: Question[] = [];
  const lines = text.split('\n');
  let currentQuestion = '';
  let questionNum = 1;

  for (const line of lines) {
    const trimmed = line.trim();
    if (/^\d+[\.\)]/.test(trimmed) || /^Q\d+/i.test(trimmed)) {
      if (currentQuestion) {
        questions.push({
          number: String(questionNum++),
          text: currentQuestion.trim(),
          marks: 5,
        });
      }
      currentQuestion = trimmed;
    } else if (trimmed && currentQuestion) {
      currentQuestion += ' ' + trimmed;
    }
  }

  if (currentQuestion) {
    questions.push({
      number: String(questionNum),
      text: currentQuestion.trim(),
      marks: 5,
    });
  }

  return questions.length > 0 ? questions : [{
    number: '1',
    text: 'Could not auto-extract questions. Please edit manually.',
    marks: 10,
  }];
}