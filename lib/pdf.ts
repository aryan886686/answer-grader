import pdfParse from 'pdf-parse';
import { PDFDocument, rgb, StandardFonts } from 'pdf-lib';
import { QuestionResult, GrammaticalError, Correction } from './db';

export async function extractTextFromPDF(buffer: Buffer): Promise<string> {
  try {
    const data = await pdfParse(buffer);
    return data.text;
  } catch (error) {
    console.error('PDF parse error:', error);
    throw new Error('Failed to extract text from PDF');
  }
}

export async function generateGradingReportPDF(
  studentName: string,
  paperTitle: string,
  questionResults: QuestionResult[],
  totalMarks: number,
  maxMarks: number,
  percentage: number
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const pageWidth = 595.28; // A4 width in points
  const pageHeight = 841.89; // A4 height in points
  const margin = 50;
  const contentWidth = pageWidth - 2 * margin;
  let y = pageHeight - margin;

  const addText = (text: string, x: number, y: number, size: number = 10, bold: boolean = false, color = rgb(0, 0, 0)) => {
    pdfDoc.getPages()[pdfDoc.getPages().length - 1].drawText(text, {
      x,
      y,
      size,
      font: bold ? fontBold : font,
      color,
      maxWidth: contentWidth,
    });
  };

  const addWrappedText = (text: string, x: number, y: number, size: number = 10, bold: boolean = false, maxWidth: number = contentWidth, lineHeight: number = 14) => {
    const page = pdfDoc.getPages()[pdfDoc.getPages().length - 1];
    const words = text.split(' ');
    let line = '';
    let currentY = y;

    for (const word of words) {
      const testLine = line + word + ' ';
      const width = (bold ? fontBold : font).widthOfTextAtSize(testLine, size);

      if (width > maxWidth && line !== '') {
        page.drawText(line.trim(), { x, y: currentY, size, font: bold ? fontBold : font, color: rgb(0, 0, 0) });
        currentY -= lineHeight;
        line = word + ' ';

        if (currentY < margin) {
          const newPage = pdfDoc.addPage([pageWidth, pageHeight]);
          currentY = pageHeight - margin;
        }
      } else {
        line = testLine;
      }
    }
    if (line.trim()) {
      page.drawText(line.trim(), { x, y: currentY, size, font: bold ? fontBold : font, color: rgb(0, 0, 0) });
      currentY -= lineHeight;
    }
    return currentY;
  };

  const checkNewPage = (requiredSpace: number) => {
    if (y < margin + requiredSpace) {
      const newPage = pdfDoc.addPage([pageWidth, pageHeight]);
      y = pageHeight - margin;
    }
  };

  // Header
  checkNewPage(60);
  addText('ANSWER SHEET GRADING REPORT', margin, y, 18, true, rgb(0.05, 0.3, 0.6));
  y -= 25;
  addText(`${paperTitle}`, margin, y, 12, false, rgb(0.3, 0.3, 0.3));
  y -= 20;
  addText(`Student: ${studentName}`, margin, y, 10, false);
  y -= 15;
  addText(`Total Marks: ${totalMarks} / ${maxMarks} (${percentage.toFixed(1)}%)`, margin, y, 12, true, percentage >= 60 ? rgb(0, 0.6, 0) : rgb(0.8, 0, 0));
  y -= 25;

  // Draw line
  const page = pdfDoc.getPages()[pdfDoc.getPages().length - 1];
  page.drawLine({
    start: { x: margin, y },
    end: { x: pageWidth - margin, y },
    thickness: 1,
    color: rgb(0.7, 0.7, 0.7),
  });
  y -= 20;

  // Questions
  for (let i = 0; i < questionResults.length; i++) {
    const qr = questionResults[i];
    checkNewPage(100);

    // Question header
    addText(`Question ${qr.questionNumber} (${qr.marksAllocated}/${qr.maxMarks} marks)`, margin, y, 11, true);
    y -= 16;

    // Question text
    addText('Question:', margin, y, 9, true);
    y -= 12;
    y = addWrappedText(qr.questionText, margin + 10, y, 9);
    y -= 8;

    // Student answer
    addText('Your Answer:', margin, y, 9, true);
    y -= 12;
    y = addWrappedText(qr.studentAnswer || '(No answer provided)', margin + 10, y, 9);
    y -= 8;

    // Expected answer
    addText('Expected Answer:', margin, y, 9, true);
    y -= 12;
    y = addWrappedText(qr.expectedAnswer, margin + 10, y, 9);
    y -= 8;

    // Feedback
    addText('Feedback:', margin, y, 9, true);
    y -= 12;
    y = addWrappedText(qr.feedback, margin + 10, y, 9);
    y -= 8;

    // Grammatical Errors
    if (qr.grammaticalErrors && qr.grammaticalErrors.length > 0) {
      addText('Grammatical Errors:', margin, y, 9, true, rgb(0.8, 0, 0));
      y -= 12;
      for (const err of qr.grammaticalErrors) {
        checkNewPage(30);
        const errText = `• [${err.type}] "${err.originalText}" → "${err.correctedText}" — ${err.explanation}`;
        y = addWrappedText(errText, margin + 10, y, 8, false, contentWidth - 20);
        y -= 4;
      }
      y -= 8;
    }

    // Corrections
    if (qr.corrections && qr.corrections.length > 0) {
      addText('Content Corrections:', margin, y, 9, true, rgb(0.8, 0.4, 0));
      y -= 12;
      for (const corr of qr.corrections) {
        checkNewPage(30);
        const corrText = `• [${corr.type}] ${corr.description} — Correct: "${corr.correctAnswer}"`;
        y = addWrappedText(corrText, margin + 10, y, 8, false, contentWidth - 20);
        y -= 4;
      }
      y -= 8;
    }

    // Separator line
    checkNewPage(20);
    page.drawLine({
      start: { x: margin, y },
      end: { x: pageWidth - margin, y },
      thickness: 0.5,
      color: rgb(0.85, 0.85, 0.85),
    });
    y -= 15;
  }

  // Summary page
  checkNewPage(100);
  addText('SUMMARY', margin, y, 14, true, rgb(0.05, 0.3, 0.6));
  y -= 25;

  addText(`Total Questions: ${questionResults.length}`, margin, y, 10);
  y -= 15;
  addText(`Correct Answers: ${questionResults.filter(q => q.isCorrect).length}`, margin, y, 10);
  y -= 15;
  addText(`Total Marks Obtained: ${totalMarks} / ${maxMarks}`, margin, y, 12, true);
  y -= 15;
  addText(`Percentage: ${percentage.toFixed(1)}%`, margin, y, 12, true, percentage >= 60 ? rgb(0, 0.6, 0) : rgb(0.8, 0, 0));
  y -= 25;

  // Grade
  let grade = 'F';
  if (percentage >= 90) grade = 'A+';
  else if (percentage >= 80) grade = 'A';
  else if (percentage >= 70) grade = 'B+';
  else if (percentage >= 60) grade = 'B';
  else if (percentage >= 50) grade = 'C';
  else if (percentage >= 40) grade = 'D';

  addText(`Grade: ${grade}`, margin, y, 14, true, percentage >= 60 ? rgb(0, 0.6, 0) : rgb(0.8, 0, 0));
  y -= 30;

  addText('--- End of Report ---', margin, y, 10, false, rgb(0.5, 0.5, 0.5));

  return pdfDoc.save();
}