import weaviate, { WeaviateClient } from "weaviate-client";
import { QueryAgent } from "weaviate-agents";
import { z } from "zod";

// Initialize Weaviate client and Query Agent
let weaviateClient: WeaviateClient | null = null;
let queryAgent: QueryAgent | null = null;

export async function getWeaviateClient(): Promise<WeaviateClient> {
  if (!weaviateClient) {
    weaviateClient = await weaviate.connectToWeaviateCloud(
      process.env.WEAVIATE_URL || "https://your-instance.weaviate.network",
      {
        authCredentials: new weaviate.ApiKey(
          process.env.WEAVIATE_API_KEY || ""
        ),
        headers: {
          "X-OpenAI-Api-Key": process.env.OPENAI_API_KEY || "",
        },
      }
    );
  }
  return weaviateClient;
}

export async function getQueryAgent(): Promise<QueryAgent> {
  if (!queryAgent) {
    const client = await getWeaviateClient();
    
    // Initialize Query Agent with the Approved_scores_data collection
    queryAgent = new QueryAgent(client, {
      collections: ["Approved_scores_data"],
    });
  }
  return queryAgent;
}

// Tool schema for searching food products
// Simplified to avoid streaming order issues
export const searchProductsSchema = z.object({
  query: z
    .string()
    .describe(
      "Natural language query to find relevant food products. You can ask about products by name, brand, category, ingredients, dietary restrictions (gluten-free, artificial sweeteners, etc.), health scores, or nutritional content. The Query Agent will intelligently understand and search the database."
    ),
});

export type SearchProductsInput = z.infer<typeof searchProductsSchema>;

/**
 * Search food products using Weaviate's Query Agent
 * The Query Agent intelligently analyzes the query and performs
 * the most relevant searches automatically
 */
export async function searchProducts({
  query,
}: SearchProductsInput) {
  const limit = 10; // Fixed limit to avoid streaming order issues
  try {
    const agent = await getQueryAgent();

    // Use Query Agent's search mode (retrieval only)
    // This lets the agent intelligently determine the best search strategy
    const searchResponse = await agent.search(query, {
      limit: limit,
    });

    // Check if results were found
    if (!searchResponse.searchResults?.objects || 
        searchResponse.searchResults.objects.length === 0) {
      return {
        success: true,
        message: "No food products found matching your query.",
        products: [],
      };
    }

    // Format the results with key nutritional and health information
    const products = searchResponse.searchResults.objects.map((obj: any) => {
      const props = obj.properties;
      return {
        id: obj.uuid,
        product_name: props.product_name,
        brand_name: props.brand_name,
        category: props.product_category,
        health_score: props.food_health_score,
        nds: props.nds,
        nbs: props.nbs,
        iqm: props.iqm,
        nutrition: {
          calories: props.calories,
          protein: props.protein,
          carbs: props.carbs,
          total_fat: props.total_fat,
          sat_fat: props.sat_fat,
          sodium: props.sodium,
          total_sugars: props.total_sugars,
          added_sugars: props.added_sugars,
          dietary_fiber: props.dietary_fiber,
        },
        ingredients: props.ingredients_text,
        serving_size: props.serving_size,
        upc: props.upc,
        // Include notable ingredient flags (only if true)
        contains: {
          ...(props.is_artificial_sweeteners && {
            artificial_sweeteners: true,
          }),
          ...(props.is_artificial_colors && { artificial_colors: true }),
          ...(props.is_artificial_flavors && { artificial_flavors: true }),
          ...(props.is_whole_grain && { whole_grain: true }),
          ...(props.is_omega_three && { omega_three: true }),
          ...(props.is_gluten && { gluten: true }),
          ...(props.is_caffeine && { caffeine: true }),
          ...(props.is_active_live_cultures && { probiotics: true }),
        },
        search_score: obj.metadata?.score,
      };
    });

    return {
      success: true,
      message: `Found ${products.length} food product(s) using Query Agent`,
      products: products,
    };
  } catch (error: any) {
    console.error("Error searching products with Query Agent:", error);
    return {
      success: false,
      message: `Error searching products: ${error.message}`,
      products: [],
    };
  }
}

