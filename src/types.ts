export type StorageType = 'fridge' | 'freezer' | 'pantry';

export interface Ingredient {
    id: string;
    name: string;
    quantity: string;
    storage: StorageType;
    expirationDate: string; // YYYY-MM-DD
    addedAt: number;
}

export interface ActivityLog {
    id: string;
    timestamp: number;
    action: 'add' | 'consume' | 'update';
    details: string;
}

export interface Dish {
    name: string;
    description: string;
    tools: string[];
    prepTime: string;
    ingredientsUsed: string[];
}

export interface DayMenu {
    lunch: Dish[];
    dinner: Dish[];
    reasoning: string;
}
