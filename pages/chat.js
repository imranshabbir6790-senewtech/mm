import { useEffect, useState, useRef } from "react";
import { supabase } from "../services/supabase";
import { marked } from "marked";
import DOMPurify from "dompurify";
import { toast } from "react-toastify";
import { usePathname, useSearchParams } from "next/navigation";

function ThinkingDots() {
  const [dots, setDots] = useState(1);
  useEffect(() => {
    const timer = setInterval(() => {
      setDots((prev) => (prev >= 3 ? 1 : prev + 1));
    }, 500);
    return () => clearInterval(timer);
  }, []);
  return <span>Thinking{".".repeat(dots)}</span>;
}

export default function Chat() {
  const searchParams = useSearchParams();
  const restaurantIdFromParams = searchParams.get("restaurant_id");
  const pathname = usePathname();
  const isMenuPage = pathname === "/menu";
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [messages, setMessages] = useState([
    {
      role: "assistant",
      content:
        "Hello! I'm MenuMind, your AI assistant. Ask me about allergens, ingredients, wine pairings, or anything else about the menu. I'm here to help you provide the best service to your customers.",
    },
  ]);
  const [typing, setTyping] = useState(false);
  const [aiTyped, setAiTyped] = useState("");
  const [restaurantId, setRestaurantId] = useState(isMenuPage ? restaurantIdFromParams : null);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef(null);
  const inputRef = useRef(null);
  const chatContainerRef = useRef(null);
  const bottomRef = useRef(null);
  const listeningRef = useRef(false);
  const lastChunkRef = useRef("");
  console.log({ user });
  const collapseExtraSpacesPreserveNewlines = (value) => {
    if (typeof value !== "string") return value;
    return value
      .split("\n")
      .map((line) => line.replace(/[ \t]{2,}/g, " "))
      .join("\n");
  };

  useEffect(() => {
    if (typeof window !== "undefined" && "webkitSpeechRecognition" in window) {
      const SpeechRecognition =
        window.SpeechRecognition || window.webkitSpeechRecognition;
      const rec = new SpeechRecognition();
      rec.continuous = true;
      rec.interimResults = false;
      rec.lang = "en-US";
      recognitionRef.current = rec;
      rec.onresult = (e) => {
        let aggregated = "";
        for (let i = e.resultIndex; i < e.results.length; i++) {
          if (e.results[i].isFinal) {
            aggregated += e.results[i][0].transcript;
          }
        }
        const transcript = aggregated.trim();
        if (!transcript || lastChunkRef.current === transcript) return;
        lastChunkRef.current = transcript;
        setInput(
          (prev) => `${prev}${prev.endsWith(" ") ? "" : " "}${transcript}`
        );
      };
      rec.onend = () => {
        if (listeningRef.current) {
          try {
            rec.start();
          } catch {}
        } else {
          setListening(false);
        }
      };
      rec.onerror = () => {
        setListening(false);
      };
    }
  }, []);

  useEffect(() => {
    listeningRef.current = listening;
  }, [listening]);

  useEffect(() => {
    // const { data: { user } } = await supabase.auth.getUser();
    // setUser(user || null);
    //   setRestaurantId(
    //     user?.user_metadata?.active_restaurant_id || null
    //   );
    //   setLoading(false);
    // supabase.auth.getSession().then(({ data }) => {
    //   console.log('useEffect running',{data})
    //   setUser(data?.session?.user || null);
    //   setRestaurantId(
    //     data?.session?.user?.user_metadata?.active_restaurant_id || null
    //   );
    //   setLoading(false);
    // });
    if (isMenuPage) {
      // For public chat on menu page, we don't need user authentication
      // Just use the restaurant ID from URL params
      setRestaurantId(restaurantIdFromParams);
      setLoading(false);
    } else {
      // For regular chat, we need user authentication
      async function fetchCurrentUser() {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        console.log('fetchCurrentUser running', { user });

        if (user) {
          console.log('fetchCurrentUser running', { user });
          
          setUser(user || null);
          setRestaurantId(user?.user_metadata?.active_restaurant_id || null);
          setLoading(false);
        }
      }
      fetchCurrentUser();
    }
    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        console.log("onAuthStateChange running", { session });
        // setUser(currentUser || null);
        // setRestaurantId(
        //   currentUser?.user_metadata?.active_restaurant_id || null
        // );
        // setLoading(false);
      }
    );
    return () => {
      listener?.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!loading && (isMenuPage ? restaurantIdFromParams : user)) {
      inputRef.current?.focus();
    }
  }, [loading, restaurantIdFromParams, user, isMenuPage]);

  useEffect(() => {
    const scrollToBottom = () => {
      bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    };
    const timer = setTimeout(scrollToBottom, 50);
    return () => clearTimeout(timer);
  }, [messages, typing, aiTyped]);

  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [input]);

  async function handleSend() {
    if (!input.trim()) return;
    const normalizedInput = collapseExtraSpacesPreserveNewlines(input);
    const outgoingMessages = [
      ...messages,
      { role: "user", content: normalizedInput },
    ];
    setMessages(outgoingMessages);
    setSending(true);
    setInput("");
    setTyping(true);
    setAiTyped("");

    try {
      if (!navigator.onLine) {
        throw new Error(
          "Connection not available. Please check your internet connection."
        );
      }
      let res;
      if (isMenuPage) {
        // Public chat endpoint for menu page
        res = await fetch("/api/public/chatBot", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            restaurant_id: restaurantIdFromParams,
            messages: outgoingMessages,
          }),
        });
      } else {
        // Regular chat endpoint with user authentication
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!user) throw new Error("User not authenticated.");

        res = await fetch("/api/chatbot", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            messages: outgoingMessages,
            restaurant_id: restaurantId,
            user_id: user.id,
          }),
        });
      }

      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(
          errorData.message || `HTTP ${res.status} ${res.statusText}`
        );
      }

      const data = await res.json();
      const reply = collapseExtraSpacesPreserveNewlines(data.reply || "");
      let i = 0;
      function typeNext() {
        setAiTyped(reply.slice(0, i));
        if (i < reply.length) {
          i++;
          setTimeout(typeNext, 20);
        } else {
          setTyping(false);
          setMessages((msgs) => [
            ...msgs,
            { role: "assistant", content: reply },
          ]);
          inputRef.current?.focus();
        }
      }
      typeNext();
    } catch (err) {
      const errorMessage =
        err.message || "Sorry, there was an error. Please try again.";
      toast.error(errorMessage);
      setMessages((msgs) => [
        ...msgs,
        { role: "assistant", content: errorMessage },
      ]);
      setTyping(false);
    }
    setSending(false);
    inputRef.current?.focus();
  }

  if (loading) return null;

  // if (!user) {
  //   if (typeof window !== "undefined") {
  //     window.location.href = "/";
  //   }
  //   return null;
  // }

  return (
    <div className="w-full flex flex-col items-center justify-center font-sans relative">
      <div className="w-full max-w-2xl h-[70vh] my-auto flex flex-col bg-white rounded-2xl shadow-[0_10px_30px_rgba(0,0,0,0.08)] overflow-hidden">
        <div className="p-4 border-b flex items-center justify-between bg-white border-gray-100">
          <div className="flex items-center">
            <svg 
              className="w-5 h-5 text-white rounded-lg bg-gray-400 mr-3 cursor-pointer" 
              fill="none" 
              stroke="currentColor" 
              viewBox="0 0 24 24"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
            <span className="w-3 h-3 bg-green-500 rounded-full mr-3"></span>
            <h2 className="font-semibold text-gray-700">MenuMind Chat</h2>
          </div>
        </div>

        {isMenuPage ? (
          !restaurantIdFromParams && (
            <div className="bg-yellow-50 border border-yellow-200 text-yellow-700 px-3.5 py-2.5 rounded-lg m-4">
              No restaurant ID provided in URL parameters.
            </div>
          )
        ) : (
          !restaurantId && (
            <div className="bg-yellow-50 border border-yellow-200 text-yellow-700 px-3.5 py-2.5 rounded-lg m-4">
              No active restaurant selected. Go to Dashboard and choose or create
              one first.
            </div>
          )
        )}

        <div
          ref={chatContainerRef}
          className="flex-1 min-h-0 overflow-y-auto p-4 flex flex-col"
        >
          {messages.map((msg, i) => (
            <div
              key={i}
              className={`my-2.5 flex items-end gap-2 ${
                msg.role === "user" ? "self-end flex-row-reverse" : "self-start"
              }`}
            >
              <div
                className={`w-8 h-8 rounded-full flex items-center justify-center text-white font-bold ${
                  msg.role === "user"
                    ? "bg-[#3B82F6E5]"
                    : "bg-gradient-to-r from-[#4F7DFF] to-[#6C4DFF]"
                }`}
              >
                {msg.role === "user" ? "U" : "MM"}
              </div>
              <div
                className={`max-w-[90%] text-base font-sans p-3 rounded-2xl shadow ${
                  msg.role === "user"
                    ? "bg-white text-gray-800 border border-gray-200 rounded-br-none"
                    : "bg-gradient-to-r from-[#4F7DFF] to-[#6C4DFF] text-white rounded-bl-none"
                }`}
                dangerouslySetInnerHTML={{
                  __html: DOMPurify.sanitize(marked.parse(msg.content)),
                }}
              />
            </div>
          ))}
          {typing && (
            <div className="my-2.5 flex items-end gap-2 self-start">
              <div className="w-8 h-8 rounded-full flex items-center justify-center text-white font-bold bg-gradient-to-r from-[#4F7DFF] to-[#6C4DFF]">
                MM
              </div>
              <div className="max-w-[90%] text-base font-sans p-3 rounded-2xl bg-gradient-to-r from-[#4F7DFF] to-[#6C4DFF] text-white rounded-bl-none shadow">
                {aiTyped ? (
                  <span
                    dangerouslySetInnerHTML={{
                      __html: DOMPurify.sanitize(marked.parse(aiTyped)),
                    }}
                  />
                ) : (
                  <ThinkingDots />
                )}
              </div>
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        <div className="p-4 bg-white z-10">
          <form
            className="relative flex items-center"
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
          >
            <textarea
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about allergens, ingredients, pairing, or upsells..."
              rows={1}
              className="w-full px-4 py-3 pr-28 border rounded-full border-transparent text-base font-sans focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:opacity-50 bg-white shadow-md resize-none leading-tight no-scrollbar"
              disabled={sending || (isMenuPage ? !restaurantIdFromParams : !restaurantId)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
            />
            <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
              <button
                type="button"
                className={`text-gray-400 hover:text-gray-600 p-2 ${
                  listening ? "text-red-500" : ""
                }`}
                title={listening ? "Stop listening" : "Hold to talk"}
                onMouseDown={() => {
                  recognitionRef.current?.start();
                  setListening(true);
                }}
                onMouseUp={() => {
                  recognitionRef.current?.stop();
                  setListening(false);
                }}
                onMouseLeave={() => {
                  if (listening) {
                    recognitionRef.current?.stop();
                    setListening(false);
                  }
                }}
                onTouchStart={(e) => {
                  e.preventDefault();
                  recognitionRef.current?.start();
                  setListening(true);
                }}
                onTouchEnd={(e) => {
                  e.preventDefault();
                  recognitionRef.current?.stop();
                  setListening(false);
                }}
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"></path>
                  <path d="M19 10v2a7 7 0 0 1-14 0v-2"></path>
                  <line x1="12" y1="19" x2="12" y2="23"></line>
                  <line x1="8" y1="23" x2="16" y2="23"></line>
                </svg>
              </button>
              <button
                type="submit"
                disabled={sending || typing || !input.trim() || (isMenuPage ? !restaurantIdFromParams : !restaurantId)}
                className="w-10 h-10 flex items-center justify-center bg-gradient-to-r from-[#4F7DFF] to-[#6C4DFF] text-white rounded-full cursor-pointer transition-opacity hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed flex-shrink-0"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <line x1="22" y1="2" x2="11" y2="13"></line>
                  <polygon points="22 2 15 22 11 13 2 9 22 2"></polygon>
                </svg>
              </button>
            </div>
          </form>
        </div>
      </div>

      <style jsx>{`
        .overflow-y-auto::-webkit-scrollbar {
          width: 6px;
        }
        .overflow-y-auto::-webkit-scrollbar-track {
          background: #f1f5f9;
        }
        .overflow-y-auto::-webkit-scrollbar-thumb {
          background: #cbd5e1;
          border-radius: 3px;
        }
        .overflow-y-auto::-webkit-scrollbar-thumb:hover {
          background: #94a3b8;
        }
        .chat-bubble {
          overflow-wrap: anywhere;
          word-break: break-word;
        }
        .no-scrollbar::-webkit-scrollbar {
          display: none;
        }
        .no-scrollbar {
          -ms-overflow-style: none;
          scrollbar-width: none;
        }
      `}</style>
      <style jsx global>{`
        html,
        body,
        #__next {
          height: 100%;
          overflow: hidden;
        }
      `}</style>
    </div>
  );
}
