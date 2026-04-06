# Family Pantry Chef (家庭智能厨师)

Family Pantry Chef is an AI-powered, local-first React web application designed to help families seamlessly manage their kitchen inventory and intelligently plan their daily meals. 

Built with modern web technologies and OpenAI integration, it learns what ingredients you have, warns you about impending expiration dates, and custom-generates daily menus catered to your family's size and cooking constraints.

## 🚀 Key Features

### 📦 Smart Inventory Management
* **Categorized Storage**: Manage items across Fridge (冷藏), Freezer (冷冻), and Pantry (常温).
* **Expiration Tracking**: Color-coded tracking shows exactly how many days are left until an ingredient turns bad. 
* **Voice Input**: Utilize the browser's Web Speech API to quickly dictate ingredients instead of typing.
* **Intelligent Input Parser**: Type `消耗两包排骨` (Consume 2 bags of ribs) or `买了一条鱼` (Bought a fish), and the AI automatically figures out the math and target ingredients without a rigid form. Fast-path regex fallbacks save API costs for simple commands.

### 🍱 AI Menu Generation
* **Context-Aware Recommendations**: Generates a tailored Lunch and Dinner menu (3 dishes each), automatically prioritizing ingredients that are closest to expiring.
* **Family Constraints**: Recipes are explicitly built around quick prep times ("快手菜"), specifically designed for a family of 4 (2 adults, 2 kids, with child-friendly non-spicy options).
* **Tool-Aware Constraints**: AI only plans meals using the kitchen tools you actually have available against the generated recipe (Steamer, Wok, Pot, Air Fryer, Oven, Pressure Cooker).
* **Seasoning Anchor**: Smart detection automatically builds meals around specialized flavor packets (e.g., Mapo Tofu sauce, Hot Pot base) to save maximum preparation time.

### 🍳 "Cook This" (Recipe Execution)
* **Automated Deduction**: Found a dish you want to make? Click the "我要做" (Cook This) button.
* **Interactive Tending**: The app automatically matches the recipe's ingredients against your fridge stock and opens a confirmation modal proposing deduction values.
* **Precision Control**: You can manually override the predicted deducted amounts (e.g. use "0.5 bags" instead of "1") before hitting confirm, keeping your inventory perfectly in sync with reality.

### 🕒 Activity Log History
* **Kitchen Paper Trail**: A scrolling "近期动态" (Activity Log) panel explicitly logs all your inventory actions.
* **Action Types**: Tracks Additions (新增), Consumptions (消耗) and Updates (更新) with precise timestamps, preserving the history of your kitchen flows.

### 💾 Local-First Architecture & Disaster Recovery
* **Privacy by Design**: Requires zero backend infrastructure or databases. All your ingredients and configuration are stored locally inside your browser's `localStorage`.
* **Bring Your Own Key**: OpenAI API Key is cached purely locally and transmitted strictly between your machine and OpenAI.
* **1-Click Backup & Restore**: Natively export your entire kitchen JSON tree to your hard drive, and use the "恢复备份" (Restore Backup) button to load it back onto any device anytime. 

## 🛠️ Technology Stack
* **Frontend Library**: React (with Vite build tooling)
* **Language**: TypeScript
* **Styling**: Vanilla CSS utilizing Glassmorphism design patterns and vibrant custom gradients. Avoids heavy framework bloat.
* **AI Driver**: OpenAI GPT-4o-mini (JSON Mode)
* **Icons**: Lucide React
