import { useState, useEffect } from 'react';
import type { Ingredient, ActivityLog } from '../types';

const STORAGE_KEY = 'family_pantry_ingredients';
const LOGS_KEY = 'family_pantry_activity_logs';

// Initial mock data if empty
const INITIAL_DATA: Ingredient[] = [
    { id: '1', name: 'Eggs', quantity: '10', storage: 'fridge', expirationDate: new Date(Date.now() + 5 * 86400000).toISOString().split('T')[0], addedAt: Date.now() },
    { id: '2', name: 'Chicken Breast', quantity: '2 lbs', storage: 'freezer', expirationDate: new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0], addedAt: Date.now() },
    { id: '3', name: 'Rice', quantity: '5 kg', storage: 'pantry', expirationDate: new Date(Date.now() + 180 * 86400000).toISOString().split('T')[0], addedAt: Date.now() },
    { id: '4', name: 'Broccoli', quantity: '1 head', storage: 'fridge', expirationDate: new Date(Date.now() + 3 * 86400000).toISOString().split('T')[0], addedAt: Date.now() },
];

export function useIngredients() {
    // 1. Ingredients State
    const [ingredients, setIngredients] = useState<Ingredient[]>(() => {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved) {
            try {
                return JSON.parse(saved);
            } catch (e) {
                console.error('Failed to parse ingredients from local storage', e);
            }
        }
        // Set initial data if nothing in storage
        localStorage.setItem(STORAGE_KEY, JSON.stringify(INITIAL_DATA));
        return INITIAL_DATA;
    });

    // 2. Activity Logs State
    const [activityLogs, setActivityLogs] = useState<ActivityLog[]>(() => {
        const saved = localStorage.getItem(LOGS_KEY);
        if (saved) {
            try {
                return JSON.parse(saved);
            } catch (e) {
                console.error('Failed to parse activity logs from local storage', e);
            }
        }
        return [];
    });

    // Persist ingredients
    useEffect(() => {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(ingredients));
    }, [ingredients]);

    // Persist logs
    useEffect(() => {
        localStorage.setItem(LOGS_KEY, JSON.stringify(activityLogs));
    }, [activityLogs]);

    // Helper to add a log entry
    const logActivity = (action: 'add' | 'consume' | 'update', details: string) => {
        const newLog: ActivityLog = {
            id: crypto.randomUUID(),
            timestamp: Date.now(),
            action,
            details
        };
        // Keep latest 100 logs to prevent infinite growth
        setActivityLogs(prev => [newLog, ...prev].slice(0, 100));
    };

    const addIngredient = (ingredient: Omit<Ingredient, 'id' | 'addedAt'>) => {
        const newIngredient: Ingredient = {
            ...ingredient,
            id: crypto.randomUUID(),
            addedAt: Date.now(),
        };
        setIngredients((prev) => [...prev, newIngredient]);
        logActivity('add', `增加了 ${ingredient.name} (${ingredient.quantity})`);
    };

    const updateIngredient = (id: string, updates: Partial<Ingredient>) => {
        setIngredients((prev) => {
            const ing = prev.find(i => i.id === id);
            if (ing) {
                let diffStr = '';
                if (updates.quantity && updates.quantity !== ing.quantity) {
                    diffStr += `数量从 ${ing.quantity} 变更为 ${updates.quantity}`;
                }
                if (diffStr) {
                    logActivity('update', `更新了 ${ing.name}: ${diffStr}`);
                }
            }
            return prev.map((i) => i.id === id ? { ...i, ...updates } : i);
        });
    };

    const removeIngredient = (id: string, logReason?: string) => {
        setIngredients((prev) => {
            const ing = prev.find(i => i.id === id);
            if (ing) {
                logActivity('consume', logReason || `消耗或移除了所有 ${ing.name}`);
            }
            return prev.filter((i) => i.id !== id);
        });
    };

    const clearAll = () => {
        if (confirm('Are you sure you want to clear all ingredients?')) {
            setIngredients([]);
            logActivity('consume', '清空了所有库存');
        }
    };

    const importIngredients = (importedData: any[]) => {
        try {
            const validIngredients: Ingredient[] = importedData.map(item => {
                // Handle older backup format with expirationDays
                let expDateStr = item.expirationDate;
                if (!expDateStr && item.expirationDays !== undefined) {
                    const d = new Date(Date.now() + item.expirationDays * 86400000);
                    expDateStr = d.toISOString().split('T')[0];
                }

                return {
                    id: item.id || crypto.randomUUID(),
                    name: item.name || '未知食材',
                    quantity: item.quantity || '1',
                    storage: item.storage || 'fridge',
                    expirationDate: expDateStr || new Date().toISOString().split('T')[0],
                    addedAt: item.addedAt || Date.now()
                };
            });
            setIngredients(validIngredients);
            logActivity('update', `批量恢复了 ${validIngredients.length} 条数据`);
            return true;
        } catch (e) {
            console.error("Import failed", e);
            return false;
        }
    };

    return {
        ingredients,
        activityLogs,
        addIngredient,
        updateIngredient,
        removeIngredient,
        logActivity,
        clearAll,
        importIngredients
    };
}
