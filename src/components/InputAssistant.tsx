import { useState, useRef, useEffect } from 'react';
import { useIngredients } from '../hooks/useIngredients';
import { useApiKey } from '../hooks/useApiKey';
import { Mic, Send, AlertCircle, Loader2 } from 'lucide-react';
import type { StorageType } from '../types';
import OpenAI from 'openai';

// Declare SpeechRecognition interface for TypeScript
declare global {
    interface Window {
        SpeechRecognition: any;
        webkitSpeechRecognition: any;
    }
}

// Helper to reliably parse quantities like "两包", "半块", "1.5kg"
function parseQuantity(str: string): { num: number; unit: string } | null {
    if (!str) return null;
    const charMap: Record<string, string> = {
        '半': '0.5', '一': '1', '两': '2', '二': '2', '三': '3',
        '四': '4', '五': '5', '六': '6', '七': '7', '八': '8', '九': '9', '十': '10'
    };
    let normalized = str;
    for (const [key, val] of Object.entries(charMap)) {
        normalized = normalized.replace(new RegExp(key, 'g'), val);
    }

    const numMatch = normalized.match(/[\d.]+/);
    const unitMatch = normalized.replace(/[\d.]+/g, '').trim();

    if (numMatch) {
        return { num: parseFloat(numMatch[0]), unit: unitMatch };
    }
    return null;
}

export function InputAssistant() {
    const { addIngredient, updateIngredient, removeIngredient, ingredients } = useIngredients();
    const { apiKey } = useApiKey();
    const [inputText, setInputText] = useState('');
    const [isRecording, setIsRecording] = useState(false);
    const [feedback, setFeedback] = useState<{ message: string, type: 'success' | 'error' | 'info' } | null>(null);
    const [isParsing, setIsParsing] = useState(false);

    const recognitionRef = useRef<any>(null);

    useEffect(() => {
        // Check for browser support
        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (SpeechRecognition) {
            recognitionRef.current = new SpeechRecognition();
            recognitionRef.current.continuous = false;
            recognitionRef.current.lang = 'zh-CN'; // Defaulting to Chinese based on user prompt
            recognitionRef.current.interimResults = false;

            recognitionRef.current.onresult = (event: any) => {
                const transcript = event.results[0][0].transcript;
                setInputText(prev => prev ? prev + ' ' + transcript : transcript);
                setFeedback({ message: 'Voice recorded.', type: 'info' });
            };

            recognitionRef.current.onerror = (event: any) => {
                setFeedback({ message: `Microphone error: ${event.error}`, type: 'error' });
                setIsRecording(false);
            };

            recognitionRef.current.onend = () => {
                setIsRecording(false);
            };
        } else {
            setFeedback({ message: 'Voice input not supported in this browser.', type: 'error' });
        }
    }, []);

    const toggleRecording = () => {
        if (!recognitionRef.current) {
            alert('Speech Recognition API is not supported in this browser. Please use Chrome or Safari.');
            return;
        }

        if (isRecording) {
            recognitionRef.current.stop();
            setIsRecording(false);
        } else {
            try {
                recognitionRef.current.start();
                setIsRecording(true);
                setFeedback({ message: 'Listening...', type: 'info' });
            } catch (e) {
                console.error(e);
            }
        }
    };

    const handleManualAdd = async () => {
        if (!inputText.trim()) return;

        if (!inputText.trim()) return;

        setIsParsing(true);
        setFeedback({ message: '正在解析...', type: 'info' });

        // Fast-path Regex check to bypass API for simple queries
        // Example Add: "鸡肉 1包 冷冻"
        // Example Consume: "消耗 鸡肉" or "吃了一包鸡腿肉" (simple keywords)

        try {
            // Very simple fast-path for exact structure:  [Name] [Quantity] [Storage]
            // e.g. "鸡肉 1包 冷冻"
            const addRegex = /^([^\s]+)\s+([^\s]+)\s+(冷藏|冷冻|干货)$/;
            const consumeRegex = /^(吃掉|消耗|吃了一?)(.*)$/;

            const addMatch = inputText.trim().match(addRegex);
            const consumeMatch = inputText.trim().match(consumeRegex);

            if (addMatch) {
                const name = addMatch[1];
                const quantity = addMatch[2];
                const storageStr = addMatch[3];
                const storage = storageStr === '冷藏' ? 'fridge' : storageStr === '冷冻' ? 'freezer' : 'pantry';

                const expDate = new Date();
                expDate.setDate(expDate.getDate() + 7);
                addIngredient({
                    name,
                    quantity,
                    storage,
                    expirationDate: expDate.toISOString().split('T')[0]
                });

                setFeedback({ message: `[离线添加] 已添加 ${name}(${quantity}) 到${storageStr}。`, type: 'success' });
                setInputText('');
                setIsParsing(false);
                setTimeout(() => setFeedback(null), 4000);
                return;
            }

            if (consumeMatch) {
                const nameKeyword = consumeMatch[2].replace(/包|盒|个|斤|g|kg/g, '').trim();

                if (nameKeyword.length > 0) {
                    // Smart Offline Matching Strategy
                    // 1. Exact Name Match
                    let target = ingredients.find(i => i.name === nameKeyword);

                    // 2. Ingredient Name includes Keyword (e.g., target="大珊瑚虾", keyword="珊瑚虾")
                    if (!target) {
                        target = ingredients.find(i => i.name.includes(nameKeyword));
                    }

                    // 3. Keyword includes Ingredient Name (e.g., target="虾", keyword="冻虾")
                    // If multiple match (e.g. "虾" and "珊瑚虾" both included in "冻珊瑚虾"), pick the LONGEST one.
                    if (!target) {
                        const matches = ingredients.filter(i => nameKeyword.includes(i.name));
                        if (matches.length > 0) {
                            target = matches.sort((a, b) => b.name.length - a.name.length)[0];
                        }
                    }

                    if (target) {
                        try {
                            const currentParsed = parseQuantity(target.quantity);
                            const consumeParsed = parseQuantity(consumeMatch[2]);

                            // If both current and consume have numbers, and it's > 0, we deduct
                            if (currentParsed && consumeParsed) {
                                if (currentParsed.num > consumeParsed.num) {
                                    const newNum = currentParsed.num - consumeParsed.num;
                                    const newQtyStr = `${newNum}${currentParsed.unit}`;
                                    updateIngredient(target.id, { quantity: newQtyStr });
                                    setFeedback({ message: `[离线记录] ${target.name} 数量已从 ${target.quantity} 更新为 ${newQtyStr}。`, type: 'success' });
                                    setInputText('');
                                    setIsParsing(false);
                                    setTimeout(() => setFeedback(null), 4000);
                                    return;
                                }
                            }
                        } catch (e) {
                            console.error("Number parsing failed, falling back to delete", e);
                        }

                        // Fallback: If no numbers found or consume >= current, just remove it
                        removeIngredient(target.id);
                        setFeedback({ message: `[离线消耗] 已吃完，底库移除：${target.name}。`, type: 'success' });
                        setInputText('');
                        setIsParsing(false);
                        setTimeout(() => setFeedback(null), 4000);
                        return;
                    }
                }
            }

            // If regex fails, fallback to OpenAI
            setFeedback({ message: 'AI 正在智能解析复杂指令...', type: 'info' });

            if (!apiKey) {
                setFeedback({ message: '未匹配到简单指令，且未配置 API Key。请在右上角配置 OpenAI API Key 启用智能解析。', type: 'error' });
                setIsParsing(false);
                return;
            }

            const openai = new OpenAI({ apiKey: apiKey, dangerouslyAllowBrowser: true });

            // 优化：仅传递 ID 和名称，不需要传递数量和存储位置去匹配。
            const inventoryMin = JSON.stringify(ingredients.map(i => ({ i: i.id, n: i.name })));

            const systemPrompt = `你是一个食材管理助手。用户会告诉你他们买了（添加）或吃了（消耗）什么。
库存JSON(i=id, n=名称): ${inventoryMin}

若是消耗，在库存找匹配的id。若添加，填空id。
必须返回严格JSON：
{"action":"add"|"consume","items":[{"id":"匹配的id或空","name":"食材短名","quantity":"数量","storage":"fridge|freezer|pantry","expirationDays":7}]}
`;

            const response = await openai.chat.completions.create({
                model: "gpt-4o-mini", // 使用更便宜且足够聪明的 mini 模型
                messages: [
                    { role: "system", content: systemPrompt },
                    { role: "user", content: inputText }
                ],
                response_format: { type: "json_object" }
            });

            const responseText = response.choices[0].message.content;
            if (!responseText) throw new Error("AI 解析失败");

            const result = JSON.parse(responseText);
            let actionText = "";

            if (result.action === 'add') {
                for (const item of result.items) {
                    const expDate = new Date();
                    expDate.setDate(expDate.getDate() + (item.expirationDays || 7));
                    addIngredient({
                        name: item.name,
                        quantity: item.quantity,
                        storage: item.storage as StorageType,
                        expirationDate: expDate.toISOString().split('T')[0]
                    });
                    const storageName = item.storage === 'fridge' ? '冷藏区' : item.storage === 'freezer' ? '冷冻区' : '干货区';
                    actionText += `已添加 ${item.name}(${item.quantity}) 到${storageName}。`;
                }
            } else if (result.action === 'consume') {
                for (const item of result.items) {
                    const existing = ingredients.find(i => i.id === item.id);
                    if (existing) {
                        try {
                            const currentParsed = parseQuantity(existing.quantity);
                            const consumeParsed = parseQuantity(String(item.quantity || ""));

                            if (currentParsed && consumeParsed) {
                                if (currentParsed.num > consumeParsed.num) {
                                    const newNum = currentParsed.num - consumeParsed.num;
                                    const newQtyStr = `${newNum}${currentParsed.unit}`;
                                    updateIngredient(existing.id, { quantity: newQtyStr });
                                    actionText += `已更新：${existing.name} (剩 ${newQtyStr})。`;
                                    continue;
                                }
                            }
                        } catch (e) {
                            console.error("AI Number parsing failed", e);
                        }

                        // Remove entirely if no parseable numbers or amount <= 0
                        removeIngredient(existing.id);
                        actionText += `已吃完/移除： ${existing.name}。`;
                    } else {
                        actionText += `未在库存找到对应食材。`;
                    }
                }
            }

            setFeedback({ message: actionText || '操作成功', type: 'success' });
            setInputText('');

        } catch (err: any) {
            console.error(err);
            setFeedback({ message: `解析出错: ${err.message}`, type: 'error' });
        } finally {
            setIsParsing(false);
            setTimeout(() => setFeedback(null), 4000);
        }
    };

    return (
        <div className="input-assistant glass-panel animate-fade-in" style={{ animationDelay: '0.1s' }}>
            <div className="assistant-header flex-row gap-sm" style={{ marginBottom: 'var(--spacing-md)' }}>
                <h2 className="text-gradient">Quick Add Assistant</h2>
                <div className="tooltip">💡
                    <span className="tooltip-text">Types or say things like: "2斤排骨放冷冻保质期30天"</span>
                </div>
            </div>

            <div className="input-container flex-col gap-sm">
                <div className="flex-row gap-sm">
                    <button
                        className={`btn-icon btn-mic ${isRecording ? 'recording pulse' : ''}`}
                        onClick={toggleRecording}
                        title="Hold to speak"
                    >
                        <Mic size={24} color={isRecording ? 'var(--color-danger)' : 'var(--color-text)'} />
                    </button>

                    <input
                        type="text"
                        className="input-field"
                        placeholder="E.g., Bought 1 carton of milk for the fridge, expires in 7 days"
                        value={inputText}
                        onChange={(e) => setInputText(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && handleManualAdd()}
                        disabled={isParsing}
                    />

                    <button className="btn btn-primary btn-add" onClick={handleManualAdd} disabled={isParsing || !inputText.trim()}>
                        {isParsing ? <Loader2 size={20} className="spin" /> : <><Send size={18} /> Add</>}
                    </button>
                </div>

                {feedback && (
                    <div className={`feedback-msg msg-${feedback.type} flex-row gap-sm`}>
                        {feedback.type === 'error' && <AlertCircle size={14} />}
                        <span>{feedback.message}</span>
                    </div>
                )}
            </div>
        </div>
    );
}
