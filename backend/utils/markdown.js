const parseMarkdownToChunks = (markdown, maxWords = 250) => {
  const text = markdown.replace(/```[\s\S]*?```/g, ' ').replace(/\r\n?/g, '\n');
  const paragraphs = text.split(/\n\s*\n/).map((paragraph) => paragraph.trim()).filter(Boolean);
  const chunks = [];
  let current = [];

  for (const paragraph of paragraphs) {
    const words = paragraph.split(/\s+/);
    if (current.length + words.length > maxWords) {
      if (current.length > 0) {
        chunks.push(current.join(' '));
        current = [];
      }
    }
    if (words.length > maxWords) {
      for (let start = 0; start < words.length; start += maxWords) {
        chunks.push(words.slice(start, start + maxWords).join(' '));
      }
    } else {
      current.push(paragraph);
    }
  }

  if (current.length > 0) {
    chunks.push(current.join(' '));
  }

  return chunks.map((chunk) => chunk.trim()).filter(Boolean);
};

module.exports = { parseMarkdownToChunks };
