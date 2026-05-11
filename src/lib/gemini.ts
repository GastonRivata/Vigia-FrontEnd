import { GoogleGenAI, Type } from "@google/genai";

const apiKey = typeof process !== 'undefined' && process.env.GEMINI_API_KEY 
  ? process.env.GEMINI_API_KEY 
  : import.meta.env.VITE_GEMINI_API_KEY;

const ai = new GoogleGenAI({ apiKey });

const EXTRACTION_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    cabecera: {
      type: Type.OBJECT,
      properties: {
        tipo: { type: Type.STRING, description: "Tipo de comprobante (e.g. Factura A, Retención)" },
        punto_venta: { type: Type.STRING, description: "Punto de venta (4 dígitos)" },
        numero: { type: Type.STRING, description: "Número de comprobante (8 dígitos)" },
        tipo_comprobante_cai: { type: Type.INTEGER, description: "Código TipoComprobanteCAI" },
        fecha: { type: Type.STRING, description: "ISO 8601 YYYY-MM-DD" },
        cuit_emisor: { type: Type.STRING },
        razon_social_emisor: { type: Type.STRING },
        cuit_receptor: { type: Type.STRING, description: "CUIT of the receiving entity (Villa María)" },
        moneda: { type: Type.STRING, description: "Standard currency code (e.g. ARS, USD)" }
      },
      required: ["tipo", "fecha", "cuit_emisor", "razon_social_emisor"]
    },
    detalle: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          codigo_articulo: { type: Type.STRING, description: "Código de artículo si existe" },
          descripcion: { type: Type.STRING },
          cantidad: { type: Type.NUMBER },
          precio: { type: Type.NUMBER },
          alicuota_iva: { type: Type.NUMBER, description: "Alicuota de IVA aplicada a este ítem, Ej: 21.0 or 10.5" },
          total: { type: Type.NUMBER }
        }
      }
    },
    totales: {
      type: Type.OBJECT,
      properties: {
        neto_gravado: { type: Type.NUMBER },
        iva_21: { type: Type.NUMBER },
        iva_105: { type: Type.NUMBER },
        percepciones: { type: Type.NUMBER },
        total: { type: Type.NUMBER }
      }
    },
    cae_cai: { type: Type.STRING },
    vencimiento_cae: { type: Type.STRING }
  }
};

export async function extractDocumentData(base64Data: string, mimeType: string) {
  const prompt = `Actuá como un Ingeniero de Integraciones Senior experto en sistemas ERP. 
  Tu objetivo es extraer con máxima precisión los datos de comprobantes de terceros para mapearlos a una estructura de inserción corporativa.
  
  REGLAS DE EXTRACCIÓN:
  1. Identificar tipo de comprobante, punto de venta, número y letra.
  2. Extraer CUIT emisor, razón social emisor, y CUIT del receptor (Villa María).
  3. Desglosar meticulosamente: Neto Gravado, No Gravado, IVA (alícuotas 21%, 10.5%, etc.), Percepciones y Total.
  4. Extraer ítems detallados: descripción, cantidad, precio unitario y subtotal.
  5. Devolver la fecha en formato ISO 8601 (YYYY-MM-DD).
  6. El JSON debe estar listo para usarse como base para un XML de facturación.
  7. IMPORTANTE: Ignorar cualquier referencia propia a organismos externos o tributarios; el enfoque es puramente corporativo y de integración de datos vía VIGIA.`;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview", 
      contents: [
        {
          parts: [
            { text: prompt },
            { inlineData: { data: base64Data, mimeType } }
          ]
        }
      ],
      config: {
        responseMimeType: "application/json",
        responseSchema: EXTRACTION_SCHEMA as any
      }
    });

    const text = response.text;
    if (!text) {
      throw new Error("No data extracted from document.");
    }
    
    return JSON.parse(text);
  } catch (error: any) {
    console.error("Gemini Extraction Error:", error);
    
    const errorString = typeof error === 'string' ? error : JSON.stringify(error) + (error.message ? error.message : "");
    if (errorString.includes("429") || errorString.includes("RESOURCE_EXHAUSTED") || errorString.includes("exceeded your current quota")) {
      throw new Error("Has excedido la cuota de uso de la API de Gemini. Espera un momento e inténtalo nuevamente, o verifica tu plan.");
    }
    
    throw new Error(error.message || "Error procesando el documento con IA.");
  }
}
