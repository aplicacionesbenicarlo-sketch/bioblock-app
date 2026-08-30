import emailjs from '@emailjs/browser';

// Estas variables vendrán del archivo .env que configuraremos más adelante
const SERVICE_ID = import.meta.env.VITE_EMAILJS_SERVICE_ID || '';
const TEMPLATE_ID = import.meta.env.VITE_EMAILJS_TEMPLATE_ID || '';
const PUBLIC_KEY = import.meta.env.VITE_EMAILJS_PUBLIC_KEY || '';

export const initEmailJS = () => {
  if (PUBLIC_KEY) {
    emailjs.init({ publicKey: PUBLIC_KEY });
  }
};

export interface EmailParams {
  to_email: string;
  subject: string;
  message: string;
  document_url?: string;
  document_name?: string;
}

export const sendDocumentEmail = async (params: EmailParams) => {
  if (!SERVICE_ID || !TEMPLATE_ID || !PUBLIC_KEY) {
    console.warn('EmailJS no está configurado. Simulando envío...');
    return new Promise(resolve => setTimeout(resolve, 1500));
  }

  try {
    const response = await emailjs.send(SERVICE_ID, TEMPLATE_ID, {
      to_email: params.to_email,
      subject: params.subject,
      message: params.message,
      document_url: params.document_url || '',
      document_name: params.document_name || 'Documento',
      reply_to: 'info@biobloc.com',
    });
    return response;
  } catch (error) {
    console.error('Error enviando email:', error);
    throw error;
  }
};
