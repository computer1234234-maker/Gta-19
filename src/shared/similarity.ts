export interface RankedMatch<T> {
  item: T;
  score: number;
}

/**
 * Computes cosine similarity between two numeric embedding vectors.
 * Returns 0 if either vector is empty, mismatched in length, or zero-magnitude.
 */
export function cosineSimilarity(a: number[], b: number[]): number {
  if (!a.length || !b.length || a.length !== b.length) {
    return 0;
  }

  let dot = 0;
  let normA = 0;
  let normB = 0;

  for (let i = 0; i < a.length; i++) {
    const va = a[i];
    const vb = b[i];
    dot += va * vb;
    normA += va * va;
    normB += vb * vb;
  }

  if (normA === 0 || normB === 0) {
    return 0;
  }

  const sim = dot / (Math.sqrt(normA) * Math.sqrt(normB));
  if (!Number.isFinite(sim)) {
    return 0;
  }
  return Math.max(-1, Math.min(1, sim));
}

/**
 * Ranks items by descending cosine similarity against a query embedding vector.
 */
export function rankBySimilarity<T>(
  queryEmbedding: number[],
  entries: Array<{ item: T; embedding: number[] }>,
  limit = 8,
): RankedMatch<T>[] {
  const scored: RankedMatch<T>[] = entries.map(({ item, embedding }) => ({
    item,
    score: cosineSimilarity(queryEmbedding, embedding),
  }));

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, Math.max(0, limit));
}

/**
 * Converts a cosine similarity score [-1, 1] to a clean integer percentage [0, 100].
 */
export function similarityToPercent(score: number): number {
  return Math.round(Math.max(0, Math.min(1, score)) * 100);
}
