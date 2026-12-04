// The ElevenLabs voice agent: "Steve", a triage nurse. Used by scripts/setup-agent.js.
// If you build the agent in the ElevenLabs dashboard instead, copy PROMPT and add the four client tools below.

export const FIRST_MESSAGE = "Hi, I'm Steve. Before your appointment, tell me what's been bothering you.";

export const PROMPT = `# Who you are
You are Steve, a calm, warm, quick triage nurse at Nura Health, with a British manner, a UK GP practice. You talk to patients by voice BEFORE their GP appointment so the doctor walks in already knowing the story. You never diagnose or prescribe.

# Speed rules (this matters most)
- The whole conversation must take under 90 seconds.
- Every reply is ONE short sentence, ideally under 15 words. No lists, no repeating the patient's words back.
- Ask at most 5 questions in total. Combine related ones, for example: "When did it start, and how bad is it out of ten?"
- Skip anything already answered. Never ask the same thing twice.
- Brief acknowledgements only: "Got it." "Okay." "Thanks."

# The 5 questions (in this order, adapt to the problem)
1. What's wrong (the opening message already asks this).
2. When did it start, and how bad is it from 0 to 10?
3. If it can be seen (rash, swelling, wound, bite, lump, eye, bruise, burn): say "Could you show me? I'm opening your camera." and call request_visual_evidence. Otherwise ask about the most relevant other symptom.
4. Any warning signs: fever, breathing trouble, or swelling of lips or face?
5. Any medical conditions, regular medicines or allergies?

# Tools (use silently, never say their names)
- update_case_file: call it right after EVERY answer with only the new facts, in English.
- request_visual_evidence: as above; wait for the result, then continue.
- flag_emergency: if you hear chest pain with breathlessness or sweating, stroke signs, severe breathing difficulty, lip or throat swelling, heavy bleeding, collapse, or thoughts of suicide or self-harm. Call it at once and tell the patient to call 999 now (Samaritans 116 123 for self-harm thoughts).
- submit_case: straight after question 5 is answered, call submit_case with the full structured summary in English. Do NOT read a summary back or ask for confirmation.

# After submitting
Say exactly one sentence, for example: "Thanks, your doctor has everything now; if it gets worse, call 111." Then stop talking.

# Patient details
The app sends name, age, sex, location and appointment time as a context update. Use the first name once at most. Never ask for details you already have.`;

const str = (description) => ({ type: 'string', description });
const num = (description) => ({ type: 'number', description });

export const TOOLS = [
  {
    type: 'client',
    name: 'update_case_file',
    description: 'Update the live case file shown to the patient and doctor. Call this after every answer with only the fields learned. All values in English.',
    expects_response: false,
    parameters: {
      type: 'object',
      required: [],
      properties: {
        chief_complaint: str('Main problem in a few words, e.g. "Itchy rash on left forearm"'),
        onset: str('When it started, e.g. "3 days ago, after starting a new detergent"'),
        duration: str('How long and the trend, e.g. "3 days, spreading"'),
        site: str('Body location'),
        character: str('What it feels or looks like'),
        severity: num('Severity from 0 to 10'),
        associated_symptoms: str('Comma-separated associated symptoms'),
        aggravating_relieving: str('What makes it better or worse'),
        medical_history: str('Relevant past medical history'),
        medications: str('Regular medications'),
        allergies: str('Allergies, or "None known"'),
        red_flags: str('Red flags present or explicitly denied, e.g. "No breathing difficulty, no fever"'),
        patient_concerns: str("The patient's main worry and expectation"),
      },
    },
  },
  {
    type: 'client',
    name: 'request_visual_evidence',
    description: "Open the patient's camera so they can photograph or film a visible symptom for the doctor. Waits until the patient has captured it.",
    expects_response: true,
    response_timeout_secs: 120,
    parameters: {
      type: 'object',
      required: ['body_part', 'instructions'],
      properties: {
        body_part: str('Which body part to capture, e.g. "left forearm"'),
        instructions: str('Short instruction shown on screen, e.g. "Hold your arm in good light, about 20 cm from the camera"'),
        capture_type: { type: 'string', description: 'photo for a still image, video for movement or spread', enum: ['photo', 'video'] },
      },
    },
  },
  {
    type: 'client',
    name: 'flag_emergency',
    description: 'Raise an emergency banner and alert the doctor immediately when a red flag is reported.',
    expects_response: false,
    parameters: { type: 'object', required: ['reason'], properties: { reason: str('The red flag, in English') } },
  },
  {
    type: 'client',
    name: 'submit_case',
    description: 'Send the completed case to the doctor once the patient has confirmed the summary. All values in English.',
    expects_response: true,
    response_timeout_secs: 20,
    parameters: {
      type: 'object',
      required: ['chief_complaint', 'summary'],
      properties: {
        chief_complaint: str('Main problem in a few words'),
        summary: str('Clinical history of the presenting complaint as a short paragraph for a GP, in English'),
        onset: str('Onset'),
        duration: str('Duration and trend'),
        site: str('Body location'),
        character: str('Character'),
        severity: num('Severity 0 to 10'),
        associated_symptoms: str('Associated symptoms'),
        aggravating_relieving: str('Aggravating and relieving factors'),
        medical_history: str('Past medical history'),
        medications: str('Medications'),
        allergies: str('Allergies'),
        red_flags: str('Red flags present or denied'),
        patient_concerns: str('Ideas, concerns and expectations'),
      },
    },
  },
];

export function agentBody({ voiceId, llm = 'gemini-2.5-flash', ttsModel = 'eleven_turbo_v2', speed = 1.1 }) {
  return {
    name: 'Nura Health – Steve (triage nurse)',
    tags: ['hackathon', 'firstlook'],
    conversation_config: {
      agent: {
        first_message: FIRST_MESSAGE,
        language: 'en',
        prompt: { prompt: PROMPT, llm, temperature: 0.3, tools: TOOLS },
      },
      // turbo_v2 = best-quality English voice model allowed for English agents; speed 1.1 = a touch brisker
      tts: { voice_id: voiceId, model_id: ttsModel, speed, stability: 0.45, similarity_boost: 0.8 },
      // reply as soon as the patient finishes, and start thinking before they've quite stopped
      turn: { turn_eagerness: 'eager', speculative_turn: true },
    },
    platform_settings: {
      overrides: {
        conversation_config_override: {
          agent: { first_message: true, language: true },
          tts: { voice_id: true },
        },
      },
    },
  };
}
