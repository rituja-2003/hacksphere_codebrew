const GEMINI_API_KEY =
  "AIzaSyAmzO4LjjVA6BEFeIcO9AX14GGFC2HGNtc";

async function getAIExplanation(issue) {

  try {

    const prompt = `

You are an expert competitive programming mentor.

Explain this coding logic issue in a beginner-friendly way.

Issue:
${issue.title}

Why:
${issue.why}

Detected Code:
${issue.snippet || "N/A"}

Fix:
${issue.fix}

Keep response:
- short
- educational
- easy to understand
- under 80 words

`;

    const response = await fetch(

      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${GEMINI_API_KEY}`,

      {
        method: "POST",

        headers: {
          "Content-Type":
            "application/json"
        },

        body: JSON.stringify({

          contents: [
            {
              parts: [
                {
                  text: prompt
                }
              ]
            }
          ]

        })

      }
    );

    const data =
      await response.json();
    console.log(data);
    if (!response.ok) {

  console.error(
    "Gemini API Error:",
    data
  );

  return (
    data?.error?.message ||
    "AI explanation unavailable."
  );
}

return (

  data?.candidates?.[0]
    ?.content?.parts?.[0]
    ?.text ||

  "AI explanation unavailable."
);

  } catch (error) {

    console.error(
      "AI Error:",
      error
    );

    return (
      "Failed to generate AI explanation."
    );
  }
}

async function getAIFixedCode(code) {

  try {

    const prompt = `

You are an expert competitive programming mentor.

Fix ALL logical issues in this code.

Rules:
- Return ONLY corrected code
- Do not explain anything
- Keep original structure if possible
- Preserve language syntax
- Do not add markdown

Code:
${code}

`;

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${GEMINI_API_KEY}`,
      {
        method: "POST",

        headers: {
          "Content-Type": "application/json"
        },

        body: JSON.stringify({
          contents: [
            {
              parts: [
                {
                  text: prompt
                }
              ]
            }
          ]
        })
      }
    );

    const data = await response.json();

    return (
      data?.candidates?.[0]
        ?.content?.parts?.[0]
        ?.text || null
    );

  } catch (error) {

    console.error(
      "AI Fix Error:",
      error
    );

    return null;
  }
}