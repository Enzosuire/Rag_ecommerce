import express from 'express';
import dotenv from 'dotenv';
import { MongoClient } from 'mongodb';
import { HuggingFaceInferenceEmbeddings } from '@langchain/community/embeddings/hf';
import { MongoDBAtlasVectorSearch } from "@langchain/mongodb";
import path from 'path';
import { fileURLToPath } from 'url';
import Groq from 'groq-sdk';  

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config();
const app = express();
const port = 3000;

app.use(express.json());
app.use(express.static('public'));

// Initialisation du client Groq
const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

// MongoDB Connection
const client = new MongoClient(process.env.MONGODB_URI);
await client.connect();
const db = client.db(process.env.MONGODB_DB);

// Embeddings
const embeddings = new HuggingFaceInferenceEmbeddings({
  model: 'sentence-transformers/paraphrase-mpnet-base-v2',
  apiKey: process.env.HUGGINGFACE_API_KEY,
});

// console.log(" API Hugging Face :", process.env.HUGGINGFACE_API_KEY);


// console.log(" Modèle effectivement utilisé:", embeddings.model);

// Vector Store pour récupérer les informations pertinentes
const leclercVectorStore = new MongoDBAtlasVectorSearch(embeddings, {
  collection: db.collection("leclerc_products_vectors"),
  indexName: "vector_index",
  textKey: "text",
  embeddingKey: "embedding",
});

// Route principale pour l'interface utilisateur
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Route API pour les questions
app.post('/api/question', async (req, res) => {
  try {
    const { question } = req.body;
    console.log("Question reçue:", question);
    
    // Recherche de produits similaires à la question
    console.log("Recherche de produits similaires...");
    const productMatches = await leclercVectorStore.similaritySearch(question, 10);
    console.log("Produits trouvés:", productMatches.length);
    
    // Si aucun produit n'est trouvé, renvoyer une réponse générique
    if (productMatches.length === 0) {
      return res.json({ answer: "Désolé, je ne trouve pas de produits correspondants à votre question." });
    }
    
    // Formatage du contexte pour le LLM
    const text = productMatches.map((product, i) => 
        `Produit ${i + 1}:
      Nom: ${product.metadata?.name}
      Description: ${product.metadata?.description}
      Catégorie: ${product.metadata?.category}
      Prix: ${product.metadata?.price}€
      Stock: ${product.metadata?.stock}`
      ).join('\n\n');
          //   const userProfileText = purchasedProducts.map(product => `${product.category} ${product.name || ''} ${product.description || ''}`).join(" ");


    
    console.log("Contexte préparé, envoi au modèle...");
    
    // Génération du prompt plus spécifique
    const prompt = `
    Tu es un assistant expert des produits Leclerc, spécialisé dans les boissons.

    Exemple :
    Question : Quelle eau gazeuse me recommandes-tu ?
    Réponse : Je vous recommande l'eau gazeuse Perrier en bouteille de 1L, au prix de 0.80€. Elle est disponible en stock. Elle est parfaite pour accompagner vos repas.

    Voici les produits disponibles :
    ${text}

    Consignes :
    - Sois clair, synthétique et professionnel.
    - Ne répète pas inutilement les infos déjà données dans la question.
    - Propose un produit prioritaire puis donne des alternatives si pertinent.

    Question du client : "${question}"

    Réponse :`;


    const response = await askGroq(prompt);
    
    console.log("Réponse générée");

    res.json({ answer: response });
  } catch (error) {
    console.error("Erreur:", error);
    res.status(500).json({ error: "Une erreur est survenue: " + error.message });
  }
});


// Fonction pour interroger Groq
async function askGroq(prompt) {
    const completion = await groq.chat.completions.create({
      model: "llama3-70b-8192", // Utilisation d'un modèle valide recommandé
      messages: [
        {
          role: "user",
          content: prompt,
        },
      ],
    });
  
    return completion.choices[0]?.message?.content || "Aucune réponse générée.";
}


app.listen(port, () => {
  console.log(`Serveur démarré sur http://localhost:3000`);
});
