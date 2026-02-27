import express from 'express';
import dotenv from 'dotenv';
import { MongoClient } from 'mongodb';
import { HuggingFaceInferenceEmbeddings } from '@langchain/community/embeddings/hf';
import { MongoDBAtlasVectorSearch } from "@langchain/mongodb";

dotenv.config();
const app = express();
const port = 3000;

// MongoDB Connection
const client = new MongoClient(process.env.MONGODB_URI);
await client.connect();
const db = client.db(process.env.MONGODB_DB);

// Embeddings
const embeddings = new HuggingFaceInferenceEmbeddings({
  modelName: 'sentence-transformers/all-MiniLM-L6-v2',
  apiKey: process.env.HUGGINGFACE_API_KEY,
});

// Vector Store
const productVectorStore = new MongoDBAtlasVectorSearch(embeddings, {
  collection: db.collection("products_vectors"),
  indexName: "vector_index",
  textKey: "text",
  embeddingKey: "embedding",
});



// Route de recommandation
app.get('/users/:userId', async (req, res) => {
  const userId = req.params.userId;

  try {
    const ordersCollection = db.collection("orders");
    const productsCollection = db.collection("products");

    const userOrders = await ordersCollection.find({ userId }).toArray();

 
    const purchasedProductIds = userOrders.flatMap(order => order.products);

    console.log(purchasedProductIds);   

    // console.log(userOrders);

    const purchasedProducts = await productsCollection.find({ id: { $in: purchasedProductIds } }).toArray();
    
    console.log(purchasedProducts); // Vérifie si ça te retourne les bons produits
    

    // const userProfileText = purchasedProducts.map(product =>`${product.name} ${product.description} `).join(" ");
    // const userProfileText = purchasedProducts.map(product => product.category).join(" ");
    // Créer un profil utilisateur 
    const userProfileText = purchasedProducts.map(product => `${product.category} ${product.name || ''} ${product.description || ''}`).join(" ");


    const userEmbedding = await embeddings.embedQuery(userProfileText);

    const similarProducts = await productVectorStore.similaritySearchVectorWithScore(userEmbedding,3);

    res.json({ recommendations: similarProducts });
    // res.json({ recommendations: purchasedProducts });




  } catch (error) {
    console.error("Erreur lors de la recommandation :", error);
    res.status(500).json({ error: "Erreur serveur" });
  }
});

app.listen(port, () => {
  console.log(`Serveur démarré sur http://localhost:${port}`);
});






// dotenv.config();
// const app = express();
// const port = 3000;

// // MongoDB Connection
// const client = new MongoClient(process.env.MONGODB_URI);
// await client.connect();
// const db = client.db(process.env.MONGODB_DB);

// // Embeddings
// const embeddings = new HuggingFaceInferenceEmbeddings({
//   modelName: 'sentence-transformers/all-MiniLM-L6-v2',
//   apiKey: process.env.HUGGINGFACE_API_KEY,
// });

// // Route de recommandation
// app.get('/users/:userId', async (req, res) => {
//   const userId = req.params.userId;

//   try {
//     const ordersCollection = db.collection("orders");
//     const productsCollection = db.collection("products");
//     const productsVectorsCollection = db.collection("products_vectors");

//     //  Récupérer les produits achetés
//     const userOrders = await ordersCollection.find({ userId }).toArray();
//     const purchasedProductIds = userOrders.flatMap(order => order.products);

//     // Récupérer les détails des produits achetés
//     const purchasedProducts = await productsCollection.find({ id: { $in: purchasedProductIds } }).toArray();

//     //  Générer l'embedding basé sur les catégories
//     const userProfileText = purchasedProducts.map(product => `${product.category} ${product.name || ''} ${product.description || ''}`).join(" ");
//     // const userProfileText = purchasedProducts.map(product =>`${product.category} ${product.description}`).join(" ");

//     const userEmbedding = await embeddings.embedQuery(userProfileText);

//     const limit =2;

//     // 4. Agrégation vectorielle dans MongoDB
//     const similarProducts = await productsVectorsCollection.aggregate([
//       {
//         $vectorSearch: {
//           index: "vector_index", // nom exact de ton index Atlas
//           path: "embedding",
//           queryVector: userEmbedding,
//           numCandidates: 100,
//           limit: limit + purchasedProductIds.length
//         }
//       },
//       {
//         $match: {
//           "metadata.id": { $nin: purchasedProductIds }
//         }
//       },
//       {
//         $limit: limit
//       },
//       {
//         $project: {
//           _id: 0,
//           id: "$metadata.id",
//           name: "$metadata.name",
//           category: "$metadata.category",
//           price: "$metadata.price",
//           stock: "$metadata.stock",
//           score: { $meta: "vectorSearchScore" }
//         }
//       }
//     ]).toArray();

//     res.json({ recommendations: similarProducts });

//   } catch (error) {
//     console.error("Erreur lors de la recommandation :", error);
//     res.status(500).json({ error: "Erreur serveur" });
//   }
// });

// app.listen(port, () => {
//   console.log(`Serveur démarré sur http://localhost:${port}`);
// });
