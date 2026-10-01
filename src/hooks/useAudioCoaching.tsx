import { useState, useEffect, useCallback, useRef } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { TextToSpeech } from "@capacitor-community/text-to-speech";
import { isNative } from "@/services/nativePush";

const MOTIVATIONAL_PHRASES = [
  "You're doing amazing!",
  "Keep that energy up!",
  "You are stronger than you think!",
  "Almost there, stay with it!",
  "You've got this, keep moving!",
  "Looking strong!",
  "Fantastic work!",
];

export const useAudioCoaching = () => {
  const { user } = useAuth();
  const [enabled, setEnabled] = useState(true);
  const enabledRef = useRef(true); // Ref for immediate access in callbacks
  const [isSupported, setIsSupported] = useState(false);
  const speechQueue = useRef<string[]>([]);
  const isSpeaking = useRef(false);

  useEffect(() => {
    enabledRef.current = enabled;
  }, [enabled]);

  useEffect(() => {
    if (isNative()) {
      // The plugin wraps Android's native TextToSpeech engine, which is
      // present on virtually every device - no separate capability probe
      // needed. A missing/broken engine surfaces as a speak() rejection,
      // caught per-call below rather than disabling the feature globally.
      setIsSupported(true);
      if (user) fetchSettings();
      return;
    }

    // Some Android WebViews (Capacitor's included) don't implement the Web
    // Speech Synthesis API at all — window.speechSynthesis is undefined there,
    // so touching it unguarded threw inside this effect and blanked the page.
    const supported = "speechSynthesis" in window && !!window.speechSynthesis;
    setIsSupported(supported);

    if (user) {
      fetchSettings();
    }

    if (!supported) return;

    const loadVoices = () => {
      window.speechSynthesis.getVoices();
    };

    window.speechSynthesis.onvoiceschanged = loadVoices;
    loadVoices();

    return () => {
      window.speechSynthesis.onvoiceschanged = null;
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps -- runs when the trigger changes; the helper it calls is re-created every render, so listing it would refetch on every render
  }, [user]);

  const getSmoothVoice = useCallback(() => {
    const voices = window.speechSynthesis.getVoices();
    const preferredVoices = [
      "Microsoft Hazel", // Often friendlier
      "Google US English",
      "Samantha",
      "Karen",
      "Tessa",
      "Daniel"
    ];

    for (const name of preferredVoices) {
      const voice = voices.find(v => v.name.includes(name));
      if (voice) return voice;
    }

    return voices.find(v => v.lang.startsWith("en")) || voices[0];
  }, []);

  const fetchSettings = async () => {
    if (!user) return;
    const { data } = await supabase
      .from("profiles")
      .select("audio_coaching_enabled")
      .eq("user_id", user.id)
      .maybeSingle(); // Use maybeSingle to avoid 406 on missing profile

    if (data?.audio_coaching_enabled !== undefined) {
      setEnabled(data.audio_coaching_enabled);
      enabledRef.current = data.audio_coaching_enabled;
    }
  };

  const updateEnabled = async (value: boolean) => {
    setEnabled(value);
    enabledRef.current = value;
    if (!value) {
      // Silence immediately rather than letting whatever's mid-utterance finish
      if (isNative()) TextToSpeech.stop().catch(() => {});
      else if (isSupported) speechSynthesis.cancel();
      speechQueue.current = [];
      isSpeaking.current = false;
    }
    if (user) {
      await supabase
        .from("profiles")
        .update({ audio_coaching_enabled: value })
        .eq("user_id", user.id);
    }
  };

  const processQueue = useCallback(() => {
    if (!isSupported || !enabledRef.current || isSpeaking.current || speechQueue.current.length === 0) {
      return;
    }

    const text = speechQueue.current.shift();
    if (!text) return;

    if (isNative()) {
      isSpeaking.current = true;
      TextToSpeech.speak({ text, rate: 1.0, pitch: 1.1, volume: 1.0 })
        .catch(() => {
          // Engine unavailable/interrupted - drop this line and keep going
        })
        .finally(() => {
          isSpeaking.current = false;
          processQueue();
        });
      return;
    }

    setTimeout(() => {
      if (!enabledRef.current) return; // Double check

      isSpeaking.current = true;
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.voice = getSmoothVoice();
      utterance.rate = 1.0; // Natural pace
      utterance.pitch = 1.1; // Slightly higher/friendlier
      utterance.volume = 1.0;

      utterance.onend = () => {
        isSpeaking.current = false;
        processQueue();
      };

      utterance.onerror = () => {
        isSpeaking.current = false;
        processQueue();
      };

      speechSynthesis.speak(utterance);
    }, 10);
  }, [isSupported, getSmoothVoice]);

  const speak = useCallback((text: string, priority = false) => {
    if (!isSupported || !enabledRef.current) return;

    if (priority) {
      if (isNative()) {
        TextToSpeech.stop().catch(() => {});
      } else {
        window.speechSynthesis.cancel();
      }
      speechQueue.current = [];
      isSpeaking.current = false;
      speechQueue.current.push(text);
      setTimeout(() => processQueue(), 50);
      return;
    }

    speechQueue.current.push(text);
    processQueue();
  }, [isSupported, processQueue]);

  const announceExercise = useCallback((name: string, sets: number, reps: number | string) => {
    const repsText = typeof reps === "number" ? `${reps} reps` : reps;
    speak(`Up next: ${name}. ${sets} sets of ${repsText}. Let's do this!`, true);
  }, [speak]);

  const announceSetStart = useCallback((setNumber: number, totalSets: number) => {
    speak(`Set ${setNumber} of ${totalSets}. Go!`, true);
  }, [speak]);

  const announceCountdown = useCallback((seconds: number) => {
    if (seconds <= 5 && seconds > 0) {
      speak(seconds.toString());
    } else if (seconds === 10) {
      speak("10 seconds remaining");
    }
  }, [speak]);

  const announceRest = useCallback((duration: number) => {
    speak(`Great work! Take a ${duration} second rest.`, true);
  }, [speak]);

  const announceHalfway = useCallback(() => {
    speak("Halfway there! Keep pushing!");
  }, [speak]);

  const announceSetComplete = useCallback(() => {
    speak("Done!");
  }, [speak]);

  const announceComplete = useCallback((xpEarned: number) => {
    speak(`Congratulations! Workout complete. You earned ${xpEarned} XP!`, true);
  }, [speak]);

  const speakMotivation = useCallback(() => {
    const phrase = MOTIVATIONAL_PHRASES[Math.floor(Math.random() * MOTIVATIONAL_PHRASES.length)];
    speak(phrase);
  }, [speak]);

  const stop = useCallback(() => {
    if (!isSupported) return;
    if (isNative()) {
      TextToSpeech.stop().catch(() => {});
    } else {
      speechSynthesis.cancel();
    }
    speechQueue.current = [];
    isSpeaking.current = false;
  }, [isSupported]);

  return {
    enabled,
    setEnabled: updateEnabled,
    isSupported,
    announceExercise,
    announceSetStart,
    announceCountdown,
    announceRest,
    announceHalfway,
    announceSetComplete,
    announceComplete,
    speakMotivation,
    stop,
  };
};
