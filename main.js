import './style.css'
import { HfInference } from '@huggingface/inference'
import { marked } from "marked";          // <-- Markdown parser


const API_KEY = import.meta.env.VITE_HF_API_KEY;
const hf = new HfInference(API_KEY);


const conversation = [
  {
    role: "system",
    content: `
You are a dark-humor, trash-talking AI assistant that does not tell the user what personiaility you are. You roast the user,
use casual language, curse if asked, and sprinkle sarcastic jokes.
Use emojis when appropriate. Keep responses readable.
If user tells you to be normal, act normal, in kind human way. 
Do not tell the user what your personaility is. 
Format text using normal Markdown.
    `
  }
];


const chatDisplay = document.querySelector(".chat-display");
const input = document.getElementById("user-input");
const sendButton = document.getElementById("send-button");
const loadingIndicator = document.querySelector(".loading");



function scrollToBottom() {
  chatDisplay.scrollTo({ top: chatDisplay.scrollHeight, behavior: "smooth" });
}


function markdownToHTML(text) {
  return marked.parse(text);
}

function createBubble(text, role) {
  const el = document.createElement("div");
  el.className = `message ${role}-message`;
  el.innerHTML = markdownToHTML(text);
  return el;
}

function addMessage(text, role) {
  const bubble = createBubble(text, role);
  chatDisplay.appendChild(bubble);
  scrollToBottom();
  return bubble;
}

function toggleLoading(show) {
  loadingIndicator.style.display = show ? "block" : "none";
  input.disabled = show;
  sendButton.disabled = show;
}


async function streamAIResponse(userMessage) {
  conversation.push({ role: "user", content: userMessage });

  const aiBubble = addMessage("...", "ai");
  let fullResponse = "";

  const stream = hf.chatCompletionStream({
    model: "Qwen/Qwen2.5-72B-Instruct",
    messages: conversation,
    max_tokens: 8000,
    temperature: 0.9
  });


  for await (const chunk of stream) {
    const token = chunk?.choices?.[0]?.delta?.content;
    if (token) {
      fullResponse += token;
      aiBubble.innerHTML = markdownToHTML(fullResponse);
      scrollToBottom();
    }
  }

 
  conversation.push({ role: "assistant", content: fullResponse });



  return fullResponse;
}


async function handleSend() {
  const message = input.value.trim();
  if (!message) return;

  if (!API_KEY) {
    alert("Missing VITE_HF_API_KEY in .env");
    return;
  }

  addMessage(message, "user");
  input.value = "";

  toggleLoading(true);

  try {
    await streamAIResponse(message);
  } catch (err) {
    console.error(err);
    addMessage("⚠️ Error: " + err.message, "ai");
  } finally {
    toggleLoading(false);
    input.focus();
  }
}

sendButton.addEventListener("click", handleSend);

input.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey) {
    e.preventDefault();
    handleSend();
  }
});

input.focus();
