import { SlidePlan, UserBranding } from "./types";

// Helper to extract JSON content even if wrapped in markdown code blocks
function extractJSON(text: string): any {
  let cleanText = text.trim();
  
  if (cleanText.includes("```")) {
    const firstMatch = cleanText.match(/```(?:json)?/);
    if (firstMatch) {
      const startIndex = firstMatch.index! + firstMatch[0].length;
      const endIndex = cleanText.lastIndexOf("```");
      if (endIndex > startIndex) {
        cleanText = cleanText.substring(startIndex, endIndex).trim();
      }
    }
  }
  
  return JSON.parse(cleanText);
}

export async function planCarousel(
  postText: string,
  screenshots: string[],
  branding: UserBranding,
  apiKey: string,
  textModel: string
): Promise<SlidePlan[]> {
  if (!apiKey) {
    throw new Error("OpenRouter API key is missing. Set it in the settings first!");
  }

  const systemInstruction = `
    You are an expert LinkedIn content strategist. 
    Analyze the provided post text and screenshots to create a 7 to 9 slide LinkedIn carousel.
    The goal is to turn complex topics into simple, educational whiteboard diagrams.
    Each slide needs:
    1. A short internal title.
    2. The main text content that should appear on the slide.
    3. A specific content and diagram description (visualPrompt) for the whiteboard.
    4. An array of exact text labels (textLabels) that are intended to be written on the whiteboard (excluding initials/websites). Keep these labels short, clear, and absolutely correct.
    
    The "visualPrompt" MUST ONLY describe the specific information, diagram, layout, and drawings to be displayed on the whiteboard for this slide. It MUST list ALL the exact text labels to be drawn on the board. It MUST NOT mention the general style (such as whiteboard material, dry-erase marker colors, camera angle, or branding initials/websites), as those are handled automatically.
    
    Example visualPrompt:
    "A central circle containing the text 'Active Learning' with arrows pointing to three surrounding rectangular boxes containing the text labels 'Active Recall', 'Spaced Repetition', and 'Dual Coding' respectively. A hand-drawn icon of a book and a clock next to the boxes."
    
    Example textLabels: ["Active Learning", "Active Recall", "Spaced Repetition", "Dual Coding"]
    
    Incorporate the content of the LinkedIn post and any key details from images into the slides.
    
    Return ONLY a valid JSON array of slide objects. Do not wrap in markdown text, just pure JSON matching this TypeScript type:
    Array<{ id: string, title: string, content: string, visualPrompt: string, textLabels: string[] }>
  `;

  const prompt = `LinkedIn Post: ${postText}. Create 7-9 educational slides based on this.`;

  // Construct message content
  const contentParts: any[] = [{ type: "text", text: prompt }];
  for (const s of screenshots) {
    contentParts.push({
      type: "image_url",
      image_url: {
        url: s // base64 data URI
      }
    });
  }

  const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${apiKey}`,
      "HTTP-Referer": window.location.origin,
      "X-Title": "CarouselGen"
    },
    body: JSON.stringify({
      model: textModel,
      messages: [
        { role: "system", content: systemInstruction },
        { role: "user", content: contentParts }
      ],
      response_format: { type: "json_object" }
    })
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`OpenRouter text completions failed: ${response.status} - ${errText}`);
  }

  const data = await response.json();
  const content = data.choices?.[0]?.message?.content;
  if (!content) {
    throw new Error("Empty response content from OpenRouter text model");
  }

  try {
    return extractJSON(content);
  } catch (e) {
    console.error("Failed to parse carousel plan JSON:", content, e);
    throw new Error("Failed to parse carousel plan. The model did not output valid JSON.");
  }
}

export async function generateSlideImage(
  visualPrompt: string,
  branding: UserBranding,
  textLabels: string[],
  apiKey: string,
  textModel: string,
  imageModel: string
): Promise<string> {
  if (!apiKey) {
    throw new Error("OpenRouter API key is missing. Set it in the settings first!");
  }

  let currentPrompt = visualPrompt;
  const attempts = 3;
  let lastImageUrl = "";
  let lastFeedback = "";

  for (let attempt = 1; attempt <= attempts; attempt++) {
    console.log(`Generating slide image. Attempt ${attempt}/${attempts}`);
    
    // Construct the prompt for the image generation model
    const fullPrompt = `A direct, flat, perfectly front-on straight camera view of a clean, white whiteboard. 
The whiteboard fills the entire frame. No tilt, no perspective angles, not tilted, no background office, no background room, no whiteboard stand, no markers on tray. Just the flat 2D surface of the board itself.

On the whiteboard is a neat, hand-drawn diagram and clear, readable handwritten text detailing the following content:
${currentPrompt}

${lastFeedback ? `Correction instructions from previous attempt: ${lastFeedback}` : ""}

Style guidelines:
- Everything is hand-drawn neatly using professional black, blue, and red dry-erase markers.
- Colorful light yellow or pink highlighter highlights are used for key terms/boxes.
- Simple, clean line-art icons and arrows showing flows.
- In the bottom right corner of the whiteboard surface, neatly handwrite: "${branding.name}" and "${branding.website}".
- Highly polished, beautiful educational chalkboard/whiteboard aesthetic.`;

    const imgResponse = await fetch("https://openrouter.ai/api/v1/images", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${apiKey}`,
        "HTTP-Referer": window.location.origin,
        "X-Title": "CarouselGen"
      },
      body: JSON.stringify({
        model: imageModel,
        prompt: fullPrompt,
        size: "768x1024" // 3:4 aspect ratio
      })
    });

    if (!imgResponse.ok) {
      const errText = await imgResponse.text();
      throw new Error(`OpenRouter image generation failed: ${imgResponse.status} - ${errText}`);
    }

    const imgData = await imgResponse.json();
    if (imgData.error) {
      throw new Error(imgData.error.message || "OpenRouter Image API Error");
    }

    const item = imgData.data?.[0];
    if (!item) {
      throw new Error("No image was returned in the OpenRouter response");
    }

    const imageUrl = item.url || (item.b64_json ? `data:image/png;base64,${item.b64_json}` : "");
    if (!imageUrl) {
      throw new Error("No image URL or base64 data found in the response");
    }

    lastImageUrl = imageUrl;

    // Skip QA checks if we have no labels, or if it is the last attempt
    if (!textLabels || textLabels.length === 0 || attempt === attempts) {
      break;
    }

    console.log(`Running QA spelling check for attempt ${attempt}...`);
    try {
      const qaResponse = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${apiKey}`,
          "HTTP-Referer": window.location.origin,
          "X-Title": "CarouselGen"
        },
        body: JSON.stringify({
          model: textModel,
          messages: [
            {
              role: "user",
              content: [
                {
                  type: "image_url",
                  image_url: {
                    url: imageUrl
                  }
                },
                {
                  type: "text",
                  text: `You are a Quality Assurance assistant checking a hand-drawn whiteboard image for spelling mistakes, typos, scrambled text, or gibberish words.
The image is supposed to contain some or all of the following exact text labels:
${textLabels.map(l => `- "${l}"`).join('\n')}

Analyze the text written on the whiteboard image carefully. Look at every word and letter.
Common image generation errors include:
- Merged, distorted, or missing letters (e.g. "Avomation" instead of "Automation", "consisttering" instead of "consistent").
- Weird symbols or completely illegible/hallucinated text in diagrams or titles.

Determine if there are any spelling mistakes, typos, scrambled letters, or gibberish/corrupted words on the board.
Be very strict. If even one letter of the target labels is scrambled, wrong, or illegible, mark "hasErrors" as true.

Return your response in JSON format. Do not wrap in markdown text, just return a raw JSON object conforming to this schema:
{
  "hasErrors": boolean,
  "feedback": "Detailed description of errors found, or empty if none"
}`
                }
              ]
            }
          ],
          response_format: { type: "json_object" }
        })
      });

      if (!qaResponse.ok) {
        console.warn(`QA check failed to complete: ${qaResponse.statusText}`);
        break; // Skip to be safe
      }

      const qaData = await qaResponse.json();
      const qaContent = qaData.choices?.[0]?.message?.content;
      if (!qaContent) {
        console.warn("QA check returned empty content");
        break;
      }

      const qaResult = extractJSON(qaContent);
      console.log(`QA Result:`, qaResult);

      if (!qaResult.hasErrors) {
        console.log(`QA passed successfully! No spelling mistakes found.`);
        break;
      } else {
        console.warn(`QA failed: ${qaResult.feedback}`);
        // Adjust the current prompt to instruct the generator to fix the spelling mistakes
        lastFeedback = `In your previous attempt, the whiteboard had spelling/text errors: ${qaResult.feedback}. Please make sure you spell these words EXACTLY and perfectly: ${textLabels.join(", ")}. Render the letters very clearly and cleanly.`;
      }
    } catch (qaErr) {
      console.error(`QA check encountered an error, skipping to be safe:`, qaErr);
      break;
    }
  }

  return lastImageUrl;
}

export async function validateOpenRouterConfig(
  apiKey: string,
  textModel: string,
  imageModel: string
): Promise<{
  keyValid: boolean;
  textModelValid: boolean;
  imageModelValid: boolean;
  error?: string;
}> {
  if (!apiKey) {
    return { keyValid: false, textModelValid: false, imageModelValid: false, error: "Please enter an API key." };
  }

  try {
    // 1. Validate API Key
    const keyRes = await fetch("https://openrouter.ai/api/v1/key", {
      method: "GET",
      headers: {
        "Authorization": `Bearer ${apiKey}`
      }
    });
    
    if (!keyRes.ok) {
      return { keyValid: false, textModelValid: false, imageModelValid: false, error: "Invalid API key or authorization failed." };
    }
    
    // 2. Fetch Models list to validate selected models
    const modelsRes = await fetch("https://openrouter.ai/api/v1/models", {
      method: "GET"
    });
    
    if (!modelsRes.ok) {
      return { keyValid: true, textModelValid: false, imageModelValid: false, error: "Key is valid, but failed to fetch model list from OpenRouter." };
    }
    
    const modelsData = await modelsRes.json();
    const availableModels: any[] = modelsData.data || [];
    
    const textModelValid = availableModels.some(m => m.id === textModel);
    const imageModelValid = availableModels.some(m => m.id === imageModel);
    
    return {
      keyValid: true,
      textModelValid,
      imageModelValid
    };
  } catch (e: any) {
    return {
      keyValid: false,
      textModelValid: false,
      imageModelValid: false,
      error: e.message || "Failed to contact OpenRouter API."
    };
  }
}
