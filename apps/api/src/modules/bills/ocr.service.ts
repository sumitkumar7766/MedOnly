import { env } from '../../config/environment';
import { AppError } from '../../utils/apiResponse';

/**
 * Configurable OCR provider abstraction merged from apps/ai-service.
 * Never fabricates extracted text — returns 503 when no OCR provider is configured.
 */
export async function extractDocumentText(
  _fileBuffer: Buffer,
  _contentType: string,
): Promise<{
  provider: string;
  pageCount: number;
  pages: Array<{ pageNumber: number; text: string; confidence: number | null }>;
}> {
  const provider = env.OCR_PROVIDER.toLowerCase();

  if (!env.ocrConfigured) {
    throw new AppError(
      503,
      'OCR provider is not configured on this server. Set OCR_PROVIDER (e.g., tesseract, google_document_ai, aws_textract, or azure_doc_intel) and credentials to enable automated extraction.',
    );
  }

  throw new AppError(
    503,
    `OCR adapter '${provider}' requires provider-specific SDK credentials/runtime in this Node.js deployment. You can continue adding line items manually in the Bill Analyzer.`,
  );
}
