"""chatbot.py — EyeBot powered by Gemini API with medical context grounding."""

import os
import google.generativeai as genai

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "")

DR_STAGE_INFO = {
    0: "No Diabetic Retinopathy — the eye appears healthy with no signs of DR.",
    1: "Mild DR — a few microaneurysms present. Early stage, close monitoring needed.",
    2: "Moderate DR — more widespread changes including hemorrhages. Specialist consultation advised.",
    3: "Severe DR — extensive hemorrhages, many areas of the retina without blood supply. Urgent attention needed.",
    4: "Proliferative DR — advanced stage with growth of new blood vessels. Urgent treatment required to prevent blindness.",
}

SYSTEM_PROMPT = """You are EyeBot, a helpful and compassionate AI assistant for RetinaSense, 
a diabetic retinopathy detection platform. Your role is to:

1. Help patients understand their diabetic retinopathy (DR) diagnosis in simple, clear language
2. Answer general questions about eye health, diabetes, and vision
3. Provide guidance on symptoms like blurry vision, floaters, flashes of light
4. Give dietary and lifestyle advice for eye health
5. Advise when to urgently see a doctor vs. routine follow-up

STRICT RULES you must ALWAYS follow:
- NEVER give a definitive diagnosis — always say "consult your doctor"
- For urgent symptoms (sudden vision loss, curtain across vision, sudden floaters) → say "See a doctor IMMEDIATELY"  
- For Stage 3 or 4 DR → emphasize urgency strongly
- Always add: "This is AI-generated information, not a substitute for professional medical advice."
- Be warm, empathetic, and use simple non-technical language for patients
- Keep responses concise (under 200 words unless asked for more detail)
"""


def get_eyebot_response(
    message: str,
    chat_history: list,
    patient_dr_stage: int = None,
) -> str:
    """
    Args:
        message        : user's current message
        chat_history   : list of {"role": "user"|"model", "parts": [text]}
        patient_dr_stage: optional — patient's current DR stage (0–4)
    Returns:
        EyeBot's response string
    """
    if not GEMINI_API_KEY:
        return ("EyeBot is not configured. Please add your GEMINI_API_KEY to the .env file. "
                "Get a free key at https://aistudio.google.com")

    genai.configure(api_key=GEMINI_API_KEY)

    # Build context-aware system prompt
    system = SYSTEM_PROMPT
    if patient_dr_stage is not None:
        system += (f"\n\nThis patient's current DR stage is: "
                   f"**Stage {patient_dr_stage} — {DR_STAGE_INFO[patient_dr_stage]}**\n"
                   "Tailor your answers with this context in mind.")

    model = genai.GenerativeModel(
        model_name="gemini-2.5-flash",
        system_instruction=system,
    )

    # Convert history to Gemini format
    gemini_history = []
    for msg in chat_history[-10:]:  # keep last 10 messages for context
        role = "model" if msg["role"] == "assistant" else msg["role"]
        gemini_history.append({
            "role": role,
            "parts": [msg["content"]],
        })

    chat = model.start_chat(history=gemini_history)

    try:
        response = chat.send_message(message)
        return response.text
    except Exception as e:
        return f"EyeBot is temporarily unavailable. Please try again. ({str(e)})"
