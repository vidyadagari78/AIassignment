import path from 'node:path';
import { marked } from 'marked';
import mammoth from 'mammoth';

export const SUPPORTED_EXTENSIONS = ['.txt', '.md', '.docx'] as const;
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB

export interface ParsedDocument {
  suggestedTitle: string;
  html: string;
  sourceType: 'txt' | 'md' | 'docx';
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function plainTextToHtml(text: string): string {
  const normalized = text.replace(/\r\n/g, '\n').trim();
  if (!normalized) {
    return '<p></p>';
  }
  return normalized
    .split(/\n{2,}/)
    .map((block) => {
      const lines = block.split('\n').map(escapeHtml).join('<br>');
      return `<p>${lines}</p>`;
    })
    .join('');
}

export async function parseUploadedFile(
  filename: string,
  buffer: Buffer
): Promise<ParsedDocument> {
  const ext = path.extname(filename).toLowerCase();
  const baseName = path.basename(filename, path.extname(filename)).trim() || 'Imported Document';

  if (ext === '.txt') {
    const text = buffer.toString('utf8');
    return {
      suggestedTitle: baseName,
      html: plainTextToHtml(text),
      sourceType: 'txt',
    };
  }

  if (ext === '.md') {
    const markdown = buffer.toString('utf8');
    const html = await marked.parse(markdown, { async: true, gfm: true, breaks: false });
    return {
      suggestedTitle: baseName,
      html: html.trim() || '<p></p>',
      sourceType: 'md',
    };
  }

  if (ext === '.docx') {
    const result = await mammoth.convertToHtml({ buffer });
    return {
      suggestedTitle: baseName,
      html: result.value.trim() || '<p></p>',
      sourceType: 'docx',
    };
  }

  throw new Error(
    `Unsupported file type "${ext || 'unknown'}". Supported types: ${SUPPORTED_EXTENSIONS.join(', ')}.`
  );
}
