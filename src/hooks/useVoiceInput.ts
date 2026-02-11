/**
 * Voice Input Hook
 * Uses Web Speech API for voice-to-text
 */

import { useState, useCallback, useRef, useEffect } from 'react'

// Speech Recognition API types
interface SpeechRecognition extends EventTarget {
  continuous: boolean
  interimResults: boolean
  lang: string
  onresult: (event: SpeechRecognitionEvent) => void
  onerror: (event: SpeechRecognitionErrorEvent) => void
  onend: () => void
  start(): void
  stop(): void
}

interface SpeechRecognitionEvent {
  results: SpeechRecognitionResultList
}

interface SpeechRecognitionErrorEvent {
  error: string
}

interface SpeechRecognitionResultList {
  [index: number]: SpeechRecognitionResult
  length: number
}

interface SpeechRecognitionResult {
  [index: number]: SpeechRecognitionAlternative
  length: number
}

interface SpeechRecognitionAlternative {
  transcript: string
}

interface WindowWithSpeechRecognition extends Window {
  SpeechRecognition?: { new (): SpeechRecognition }
  webkitSpeechRecognition?: { new (): SpeechRecognition }
}

const getSpeechRecognition = (): SpeechRecognition | null => {
  const SpeechRecognition = (window as WindowWithSpeechRecognition).SpeechRecognition
    || (window as WindowWithSpeechRecognition).webkitSpeechRecognition
  if (!SpeechRecognition) return null

  const recognition = new SpeechRecognition()
  recognition.continuous = false
  recognition.interimResults = false
  recognition.lang = 'en-US'
  return recognition
}

const isSpeechSupported = (): boolean => {
  return 'webkitSpeechRecognition' in window || 'SpeechRecognition' in window
}

export function useVoiceInput() {
  const [isListening, setIsListening] = useState(false)
  const [isSupported] = useState(isSpeechSupported)
  const recognitionRef = useRef<SpeechRecognition | null>(getSpeechRecognition())

  // Cleanup on unmount
  useEffect(() => {
    const recognition = recognitionRef.current
    return () => {
      if (recognition) {
        recognition.stop()
      }
    }
  }, [])

  const startListening = useCallback((onResult: (text: string) => void, onError?: (error: string) => void) => {
    if (!isSupported || !recognitionRef.current || isListening) {
      return
    }

    setIsListening(true)

    recognitionRef.current.onresult = (event: SpeechRecognitionEvent) => {
      const transcript = event.results[0][0].transcript
      onResult(transcript)
    }

    recognitionRef.current.onerror = (event: SpeechRecognitionErrorEvent) => {
      console.error('Speech recognition error:', event.error)
      onError?.(event.error)
      setIsListening(false)
    }

    recognitionRef.current.onend = () => {
      setIsListening(false)
    }

    recognitionRef.current.start()
  }, [isSupported, isListening])

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      recognitionRef.current.stop()
      setIsListening(false)
    }
  }, [])

  return {
    isListening,
    isSupported,
    startListening,
    stopListening,
  }
}
