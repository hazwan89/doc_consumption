const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:4000';

export async function getEmbedding(text: string, jwtToken?: string): Promise<number[]> {
  const token = jwtToken || localStorage.getItem('jwtToken');
  const embedUrl = localStorage.getItem('embedUrl');
  const embedModel = localStorage.getItem('embedModel');

  // If custom API configured, use it
  if (embedUrl && token) {
    try {
      const response = await fetch(embedUrl, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: embedModel,
          input: text,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Embedding API error');
      return data.data?.[0]?.embedding || data.embedding;
    } catch (error) {
      console.error('Custom embedding API failed:', error);
    }
  }

  // Fallback to backend API
  try {
    const response = await fetch(`${API_BASE_URL}/embed`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text }),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Backend embedding error');
    return data.embedding;
  } catch (error) {
    console.error('Embedding failed:', error);
    throw error;
  }
}

export async function callLLM(question: string, contextChunks: string[], jwtToken?: string): Promise<string> {
  const token = jwtToken || localStorage.getItem('jwtToken');
  const llmUrl = localStorage.getItem('llmUrl');
  const llmModel = localStorage.getItem('llmModel');

  // If custom API configured, use it
  if (llmUrl && token) {
    try {
      const response = await fetch(llmUrl, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: llmModel,
          prompt: question,
          context: contextChunks.join('\n'),
          max_tokens: 500,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'LLM API error');
      return data.response || data.data?.[0]?.text || '';
    } catch (error) {
      console.error('Custom LLM API failed:', error);
    }
  }

  // Fallback to backend API
  try {
    const response = await fetch(`${API_BASE_URL}/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question, contextChunks }),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Backend LLM error');
    return data.answer;
  } catch (error) {
    console.error('LLM call failed:', error);
    throw error;
  }
}

export async function uploadDocument(file: File): Promise<{ fileName: string; chunkCount: number }> {
  const formData = new FormData();
  formData.append('file', file);

  try {
    const response = await fetch(`${API_BASE_URL}/upload`, {
      method: 'POST',
      body: formData,
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Upload failed');
    return data;
  } catch (error) {
    console.error('Upload failed:', error);
    throw error;
  }
}
