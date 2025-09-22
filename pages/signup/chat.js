import { useEffect, useLayoutEffect, useState, useRef } from "react";
import { supabase } from "../../services/supabase";
import { marked } from "marked";
import DOMPurify from "dompurify";
import { JSDOM } from "jsdom";
import { toast } from "react-toastify";
import LoadingSpinner from "../../components/LoadingSpinner";
import Link from "next/link";
import { useRouter } from "next/router";

// Helper function to safely sanitize HTML content
const sanitizeHtml = (html) => {
  try {
    // Check if we're in browser environment
    if (typeof window !== 'undefined') {
      return DOMPurify.sanitize(html);
    } else {
      // For server-side rendering, create a JSDOM instance
      const window = new JSDOM('').window;
      const purify = DOMPurify(window);
      return purify.sanitize(html);
    }
  } catch (error) {
    console.error('Error sanitizing HTML:', error);
    // Fallback: return the original HTML if sanitization fails
    return html;
  }
};

function ThinkingDots() {
  const [dots, setDots] = useState(1);
  useEffect(() => {
    if (dots >= 3) {
      const t = setTimeout(() => setDots(1), 500);
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => setDots(dots + 1), 500);
    return () => clearTimeout(t);
  }, [dots]);
  return <span>Thinking{".".repeat(dots)}</span>;
}

export default function SignupChat() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [messages, setMessages] = useState([
    { role: "assistant", content: "Hi! Ask me anything about the menu." },
  ]);
  const [typing, setTyping] = useState(false);
  const [aiTyped, setAiTyped] = useState("");
  const [restaurantId, setRestaurantId] = useState(null);
  const [restaurantName, setRestaurantName] = useState("");
  const [hasRecipes, setHasRecipes] = useState(false);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef(null);
  const [showDropdown, setShowDropdown] = useState(false);

  // Fetch restaurant name and recipes when restaurantId changes
  useEffect(() => {
    async function fetchNameAndRecipes() {
      if (restaurantId) {
        const { data, error } = await supabase
          .from("restaurants")
          .select("name")
          .eq("id", restaurantId)
          .single();
        if (!error && data?.name) setRestaurantName(data.name);
        else setRestaurantName("");
        // Fetch recipes count for this restaurant
        const { count, error: recipeError } = await supabase
          .from("recipes")
          .select("*", { count: "exact", head: true })
          .eq("restaurant_id", restaurantId);
        setHasRecipes(!recipeError && count > 0);
      } else {
        setRestaurantName("");
        setHasRecipes(false);
      }
    }
    fetchNameAndRecipes();
  }, [restaurantId]);

  // Initialise SpeechRecognition (browser)
  useEffect(() => {
    if (typeof window !== "undefined" && "webkitSpeechRecognition" in window) {
      const SpeechRecognition =
        window.SpeechRecognition || window.webkitSpeechRecognition;
      const rec = new SpeechRecognition();
      rec.continuous = false;
      rec.interimResults = false;
      rec.lang = "en-US";
      recognitionRef.current = rec;
      rec.onresult = (e) => {
        const transcript = e.results[0][0].transcript.trim();
        setInput(transcript);
      };
      rec.onend = () => setListening(false);
      rec.onerror = () => setListening(false);
    }
  }, []);

  const inputRef = useRef(null);
  const chatContainerRef = useRef(null);

  // Enhanced scroll to bottom function
  const scrollToBottom = () => {
    if (chatContainerRef.current) {
      const container = chatContainerRef.current;
      // Use requestAnimationFrame for better performance
      requestAnimationFrame(() => {
        container.scrollTop = container.scrollHeight;
      });
    }
  };

  // Scroll to bottom whenever messages change
  useLayoutEffect(() => {
    scrollToBottom();
  }, [messages]);

  // Scroll to bottom during AI typing
  useLayoutEffect(() => {
    if (typing) {
      scrollToBottom();
    }
  }, [typing, aiTyped]);

  // Additional scroll effect for when new messages are added
  useEffect(() => {
    if (messages.length > 1) {
      // Skip initial message
      // Multiple scroll attempts with different timing
      scrollToBottom();
      setTimeout(scrollToBottom, 0);
      setTimeout(scrollToBottom, 50);
      setTimeout(scrollToBottom, 150);
    }
  }, [messages.length]);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setUser(data?.session?.user || null);
      setRestaurantId(
        data?.session?.user?.user_metadata?.active_restaurant_id || null
      );
      setLoading(false);
    });
    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        setUser(session?.user || null);
        setRestaurantId(
          session?.user?.user_metadata?.active_restaurant_id || null
        );
      }
    );
    return () => {
      listener?.subscription.unsubscribe();
    };
  }, []);

  // Focus the input once the page is ready
  useEffect(() => {
    if (!loading && inputRef.current) {
      inputRef.current.focus();
    }
  }, [loading]);

  async function handleSend() {
    if (!input.trim()) return;
    setMessages((msgs) => [...msgs, { role: "user", content: input }]);
    setSending(true);
    setInput("");
    setTyping(true);
    setAiTyped("");

    // Scroll to bottom immediately after sending
    scrollToBottom();
    try {
      // Offline guard before any network calls
      if (typeof navigator !== "undefined" && navigator.onLine === false) {
        const content = "Connection not available. Please check your internet connection and try again.";
        toast.error(content);
        setTyping(false);
        setMessages((msgs) => [...msgs, { role: "assistant", content }]);
        setSending(false);
        inputRef.current?.focus();
        return;
      }
      // Fetch user_id and credits
      const {
        data: { user },
      } = await supabase.auth.getUser();
      
      // For signup flow, we don't strictly require authentication
      const userId = user?.id || 'guest-user';
      
      const res = await fetch("/api/chatbot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: [...messages, { role: "user", content: input }],
          restaurant_id: restaurantId,
          user_id: userId,
        }),
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status} ${res.statusText}`);
      }
      const data = await res.json();
      // Animate AI typing
      let i = 0;
      function typeNext() {
        setAiTyped(data.reply.slice(0, i));
        // Scroll during typing to keep up with new content
        scrollToBottom();
        if (i < data.reply.length) {
          i++;
          setTimeout(typeNext, 4 + Math.random() * 13); // 3x faster
        } else {
          setTyping(false);
          setMessages((msgs) => [
            ...msgs,
            { role: "assistant", content: data.reply },
          ]);
          // Ensure final scroll after message is complete
          setTimeout(scrollToBottom, 50);
          setTimeout(scrollToBottom, 150);
          if (inputRef.current) {
            inputRef.current.focus();
          }
        }
      }
      typeNext();
    } catch (err) {
      setTyping(false);
      const offline = (typeof navigator !== "undefined" && navigator.onLine === false) ||
        /Failed to fetch|NetworkError|Load failed|Network request failed|The network connection was lost/i.test(
          String(err?.message || "")
        );
      const networkMsg =
        "Connection not available. Please check your internet connection and try again.";
      const genericMsg = "Sorry, there was an error. Please try again.";
      const content = offline ? networkMsg : genericMsg;
      toast.error(content);
      setMessages((msgs) => [
        ...msgs,
        { role: "assistant", content },
      ]);
    }
    setSending(false);
    inputRef.current?.focus();
  }

  const goToDashboard = () => {
    router.push("/dashboard");
  };

  if (loading)
    return <LoadingSpinner />;

  return (
    <div className="w-full h-screen flex flex-col font-sans relative overflow-hidden">
      {/* Header with dropdown */}
      <div className="bg-[#1F74F2] text-white py-4 px-6 flex justify-between items-center shadow-md">
        <div className="flex items-center gap-3">
          <img src="/Menu-Mind-logo.png" alt="MenuMind logo" className="w-10 h-10" />
          <h1 className="text-xl font-semibold">MenuMind Chat</h1>
        </div>
        <div className="relative">
          <button 
            className="text-white px-4 py-2 rounded-lg flex items-center gap-2  transition-colors border border-blue-100"
            onClick={() => setShowDropdown(!showDropdown)}
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-blue-500" fill="none" viewBox="0 0 24 24" stroke="#ffffff">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9m-9 9a9 9 0 019-9" />
            </svg>
            hello
            <svg 
              className={`w-4 h-4 ml-1 text-white transform transition-transform duration-200 ${showDropdown ? 'rotate-180' : ''}`} 
              fill="none" 
              stroke="#ffffff" 
              viewBox="0 0 24 24" 
              xmlns="http://www.w3.org/2000/svg"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7"></path>
            </svg>
          </button>
          {showDropdown && (
            <div className="absolute right-0 mt-2 w-64 bg-white rounded-lg shadow-lg z-50 overflow-hidden">
              <div className="flex items-center p-4 border-b border-gray-100">
                <div className="bg-gray-200 rounded-full w-12 h-12 flex items-center justify-center mr-3">
                  <span className="text-gray-400 text-sm">logo</span>
                </div>
                <div className="flex flex-col">
                  <span className="font-medium text-gray-800">hello</span>
                  <span className="text-sm text-gray-500">restaurant location</span>
                </div>
                <div className="ml-auto">
                  <svg className="w-5 h-5 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                </div>
              </div>
              
              <div className="py-1">
                <Link 
                  href="/dashboard" 
                  className="block px-4 py-3 text-gray-800 hover:bg-blue-50 cursor-pointer"
                >
                  View Analytic Dashboard
                </Link>
                <Link 
                  href="/dashboard" 
                  className="block px-4 py-3 text-gray-800 hover:bg-blue-50 cursor-pointer"
                >
                  Settings
                </Link>
                <Link 
                  href="/" 
                  className="block px-4 py-3 text-gray-800 hover:bg-blue-50 cursor-pointer"
                >
                  Help & Support
                </Link>
                <div className="border-t border-gray-100 mt-2">
                  <Link 
                    href="/" 
                    className="flex items-center justify-between px-4 py-3 text-blue-400 hover:bg-blue-50 cursor-pointer"
                  >
                    log out
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" />
                    </svg>
                  </Link>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
      
      <div
        ref={chatContainerRef}
        className="flex-1 overflow-y-auto p-4 flex flex-col md:p-4 p-3 pb-32 md:pb-40"
        style={{ scrollBehavior: "smooth" }}
      >
        {messages.map((msg, i) => (
          <div
            key={i}
            className={`my-2.5 ${
              msg.role === "user" ? "text-right" : "text-left"
            }`}
          >
            <div
              className={`inline-block rounded-2xl shadow-sm px-3.5 py-2 max-w-[80%] break-all whitespace-pre-wrap text-base font-sans md:px-3.5 md:py-2 md:text-base px-3 py-1.5 text-sm ${
                msg.role === "user"
                  ? "bg-blue-400 text-white rounded-br-sm"
                  : "bg-cyan-200 text-gray-900 rounded-bl-sm"
              }`}
              dangerouslySetInnerHTML={{
                __html:
                  msg.role === "assistant"
                    ? sanitizeHtml(
                        marked.parse(
                          i === messages.length - 1 && typing && aiTyped
                            ? aiTyped
                            : msg.content
                        )
                      )
                    : sanitizeHtml(marked.parse(msg.content)),
              }}
            />
          </div>
        ))}
        {/* Animated Thinking... indicator */}
        {typing && !aiTyped && (
          <div className="text-left my-2.5 text-gray-500 text-base font-sans">
            <ThinkingDots />
          </div>
        )}
        {/* AI typing effect */}
        {typing && aiTyped && (
          <div className="my-2.5 text-left">
            <span
              className="inline-block bg-cyan-200 text-gray-900 rounded-2xl px-3.5 py-2 max-w-[80%] break-all whitespace-pre-wrap text-base font-sans rounded-bl-sm md:px-3.5 md:py-2 md:text-base px-3 py-1.5 text-sm"
              dangerouslySetInnerHTML={{
                __html: sanitizeHtml(marked.parse(aiTyped)),
              }}
            />
          </div>
        )}
      </div>

      {/* Fixed Input Bar */}
      <div className="fixed bottom-0 left-0 right-0 p-4 bg-[#c5e2ff] border-t border-gray-200 z-20">
        <form
          className="flex gap-2 justify-center items-center max-w-full"
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }}
        >
          <input
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about the menu..."
            className="flex-1 px-3 py-2 rounded-lg border border-blue-200 text-base font-sans focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:opacity-50 md:px-3 md:py-3 px-2 py-2 bg-white"
            disabled={sending}
          />
          <button
            type="submit"
            disabled={sending || typing || !input.trim()}
            className={`text-white border-none rounded-full cursor-pointer font-sans p-2.5 ${
              sending || typing || !input.trim()
                ? "bg-blue-400 cursor-not-allowed"
                : "bg-[#1F74F2] hover:bg-[#1F74F2]/60"
            }`}
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 20 20"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                d="M9.99984 15.8332L9.99984 4.1665M9.99984 4.1665L4.1665 9.99984M9.99984 4.1665L15.8332 9.99984"
                stroke="#F3F3F3"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
          {recognitionRef.current ? (
            <button
              type="button"
              onMouseDown={() => {
                if (recognitionRef.current && !listening) {
                  try {
                    recognitionRef.current.start();
                    setListening(true);
                  } catch {}
                }
              }}
              onMouseUp={() => {
                if (recognitionRef.current && listening) {
                  recognitionRef.current.stop();
                }
              }}
              onTouchStart={(e) => {
                e.preventDefault();
                if (recognitionRef.current && !listening) {
                  try {
                    recognitionRef.current.start();
                    setListening(true);
                  } catch {}
                }
              }}
              onTouchEnd={(e) => {
                e.preventDefault();
                if (recognitionRef.current && listening)
                  recognitionRef.current.stop();
              }}
              className={`text-white border-none rounded-full w-10 h-10 flex items-center justify-center text-xl cursor-pointer md:w-10 md:h-10 w-8 h-8 ${
                listening ? "bg-orange-400" : "bg-[#1F74F2]"
              }`}
              title={listening ? "Listening..." : "Hold to talk"}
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
                <path d="M12 1a3 3 0 0 1 3 3v7a3 3 0 0 1-6 0V4a3 3 0 0 1 3-3z"></path>
                <path d="M19 10v2a7 7 0 0 1-14 0v-2"></path>
                <line x1="12" y1="19" x2="12" y2="23"></line>
                <line x1="8" y1="23" x2="16" y2="23"></line>
              </svg>
            </button>
          ) : null}
        </form>
      </div>

        {/* Custom scrollbar styling */}
      <style jsx>{`
        .overflow-y-auto::-webkit-scrollbar {
          width: 6px;
        }
        .overflow-y-auto::-webkit-scrollbar-track {
          background: transparent;
        }
        .overflow-y-auto::-webkit-scrollbar-thumb {
          background: #d1d5db;
          border-radius: 3px;
        }
        .overflow-y-auto::-webkit-scrollbar-thumb:hover {
          background: #9ca3af;
        }

        /* no explicit height here to avoid double scrollbars */
      `}</style>
    </div>
  );
}