import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import cors from "cors";
import { GoogleGenAI } from "@google/genai";
import { MercadoPagoConfig, Preference } from "mercadopago";
import * as admin from 'firebase-admin';

// Initialize Firebase Admin for server-side trusted operations
// If running in Cloud Run, it can auto-discover credentials if set up correctly, 
// but for the AI Studio preview environment we can just init without cert if we don't have one,
// though it might fail without GOOGLE_APPLICATION_CREDENTIALS.
// We'll skip admin initialization if we just rely on client-side logic + Firestore Rules,
// but for Mercado Pago webhook, we NEED to update Firestore securely.
// We'll just initialize it and handle errors.
try {
  admin.initializeApp();
} catch (e) {
  console.log("Firebase Admin initialization error:", e);
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(cors());
  app.use(express.json());

  // 1. Gemini AI Route (Support Bot)
  app.post("/api/chat", async (req, res) => {
    try {
      const { message, history } = req.body;
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        return res.status(500).json({ error: "GEMINI_API_KEY not configured." });
      }

      const ai = new GoogleGenAI({ apiKey });
      const prompt = `You are a helpful support assistant for a gaming community marketplace where people buy and sell virtual items and accounts. 
      The user is asking: "${message}". 
      If you can solve it directly, do so. If you cannot solve it or they want to speak to a human/admin, you should reply with exactly: "[ESCALATE]".
      Keep responses concise and helpful.`;

      const response = await ai.models.generateContent({
        model: 'gemini-3.6-flash',
        contents: prompt,
      });

      res.json({ text: response.text });
    } catch (error: any) {
      console.error("Gemini Error:", error);
      res.status(500).json({ error: error.message });
    }
  });

  // 2. Mercado Pago Routes
  const client = process.env.MP_ACCESS_TOKEN ? new MercadoPagoConfig({ accessToken: process.env.MP_ACCESS_TOKEN }) : null;

  app.post("/api/create_preference", async (req, res) => {
    if (!client) return res.status(500).json({ error: "Mercado Pago is not configured. Missing MP_ACCESS_TOKEN." });
    
    try {
      const { title, price, quantity, productId, buyerEmail, sellerId } = req.body;
      const preference = new Preference(client);
      
      const appUrl = process.env.APP_URL || `http://localhost:${PORT}`;

      const result = await preference.create({
        body: {
          items: [
            {
              id: productId,
              title,
              quantity: Number(quantity),
              unit_price: Number(price),
              currency_id: 'BRL',
            },
          ],
          payer: {
            email: buyerEmail,
          },
          back_urls: {
            success: `${appUrl}/checkout/success`,
            failure: `${appUrl}/checkout/failure`,
            pending: `${appUrl}/checkout/pending`,
          },
          auto_return: "approved",
          metadata: {
            productId,
            sellerId,
            buyerEmail,
          },
        },
      });

      res.json({ id: result.id, init_point: result.init_point });
    } catch (error: any) {
      console.error("MP Error:", error);
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/webhook", async (req, res) => {
    // Mercado Pago webhook to fulfill order
    const payment = req.body;
    console.log("Webhook received:", payment);
    // Ideally we verify payment status via MP API and then update Firestore via firebase-admin
    // For this prototype, we just acknowledge receipt.
    res.sendStatus(200);
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
