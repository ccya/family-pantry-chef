import { useState, useEffect } from 'react';

const API_KEY_STORAGE_KEY = 'family_pantry_openai_key';
const API_KEY_EVENT = 'family_pantry_apikey_change';

export function useApiKey() {
    const [apiKey, setApiKeyState] = useState<string>(() => {
        return localStorage.getItem(API_KEY_STORAGE_KEY) || '';
    });

    useEffect(() => {
        const handleKeyChange = () => {
            setApiKeyState(localStorage.getItem(API_KEY_STORAGE_KEY) || '');
        };
        window.addEventListener(API_KEY_EVENT, handleKeyChange);
        return () => window.removeEventListener(API_KEY_EVENT, handleKeyChange);
    }, []);

    const setApiKey = (key: string) => {
        setApiKeyState(key);
        localStorage.setItem(API_KEY_STORAGE_KEY, key);
        window.dispatchEvent(new Event(API_KEY_EVENT));
    };

    const removeApiKey = () => {
        setApiKeyState('');
        localStorage.removeItem(API_KEY_STORAGE_KEY);
        window.dispatchEvent(new Event(API_KEY_EVENT));
    };

    return { apiKey, setApiKey, removeApiKey };
}
