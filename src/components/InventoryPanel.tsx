import { useState, useRef } from 'react';
import { useIngredients } from '../hooks/useIngredients';
import { Refrigerator, Snowflake, Archive, Trash2, Calendar, Search, Download, Upload } from 'lucide-react';
import type { StorageType } from '../types';

export function InventoryPanel() {
    const { ingredients, removeIngredient, updateIngredient, importIngredients } = useIngredients();
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [filter, setFilter] = useState<StorageType | 'all'>('all');
    const [search, setSearch] = useState('');

    const filteredIngredients = ingredients.filter(ing => {
        const matchesFilter = filter === 'all' || ing.storage === filter;
        const matchesSearch = ing.name.toLowerCase().includes(search.toLowerCase());
        return matchesFilter && matchesSearch;
    });

    const getStorageIcon = (type: StorageType) => {
        switch (type) {
            case 'fridge': return <Refrigerator size={18} className="icon-fridge" />;
            case 'freezer': return <Snowflake size={18} className="icon-freezer" />;
            case 'pantry': return <Archive size={18} className="icon-pantry" />;
        }
    };

    const getDaysUntilExpiry = (dateString: string) => {
        const expiry = new Date(dateString);
        const today = new Date();
        const diffTime = expiry.getTime() - today.getTime();
        return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    };

    const getExpiryStatus = (days: number) => {
        if (days < 0) return 'expired';
        if (days <= 3) return 'warning';
        return 'good';
    };

    const handleExport = () => {
        const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(ingredients, null, 2));
        const downloadAnchorNode = document.createElement('a');
        downloadAnchorNode.setAttribute("href", dataStr);
        const dateStr = new Date().toISOString().split('T')[0];
        downloadAnchorNode.setAttribute("download", `family_pantry_backup_${dateStr}.json`);
        document.body.appendChild(downloadAnchorNode);
        downloadAnchorNode.click();
        downloadAnchorNode.remove();
    };

    const handleImportClick = () => {
        fileInputRef.current?.click();
    };

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (event) => {
            try {
                const text = event.target?.result as string;
                const json = JSON.parse(text);
                if (Array.isArray(json)) {
                    importIngredients(json);
                } else {
                    alert("文件格式不正确，必须为包含对象的 JSON 数组。");
                }
            } catch (err) {
                alert("读取文件失败，请确保格式正确。");
            }
            if (fileInputRef.current) fileInputRef.current.value = '';
        };
        reader.readAsText(file);
    };

    return (
        <div className="inventory-panel glass-panel animate-fade-in">
            <div className="flex-row justify-between" style={{ marginBottom: 'var(--spacing-lg)' }}>
                <h2>Current Inventory</h2>
                <div className="status-summary flex-row gap-md">
                    <div className="badge badge-fridge">
                        <Refrigerator size={16} /> {ingredients.filter(i => i.storage === 'fridge').length}
                    </div>
                    <div className="badge badge-freezer">
                        <Snowflake size={16} /> {ingredients.filter(i => i.storage === 'freezer').length}
                    </div>
                    <div className="badge badge-pantry">
                        <Archive size={16} /> {ingredients.filter(i => i.storage === 'pantry').length}
                    </div>
                </div>
                <div className="flex-row gap-sm">
                    <button className="btn btn-secondary" onClick={handleImportClick} style={{ padding: '0.25rem 0.5rem', fontSize: '0.85rem' }}>
                        <Upload size={14} /> 恢复备份
                    </button>
                    <button className="btn btn-secondary" onClick={handleExport} style={{ padding: '0.25rem 0.5rem', fontSize: '0.85rem' }}>
                        <Download size={14} /> 一键备份
                    </button>
                    <input type="file" accept=".json" style={{ display: 'none' }} ref={fileInputRef} onChange={handleFileChange} />
                </div>
            </div>

            <div className="controls flex-row gap-md" style={{ marginBottom: 'var(--spacing-lg)' }}>
                <div className="search-box flex-row" style={{ flex: 1, position: 'relative' }}>
                    <Search size={18} style={{ position: 'absolute', left: '12px', color: 'var(--color-text-muted)' }} />
                    <input
                        type="text"
                        className="input-field"
                        placeholder="Search ingredients..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        style={{ paddingLeft: '40px' }}
                    />
                </div>
                <div className="filter-buttons flex-row gap-sm">
                    <button className={`btn-filter ${filter === 'all' ? 'active' : ''}`} onClick={() => setFilter('all')}>All</button>
                    <button className={`btn-filter fridge ${filter === 'fridge' ? 'active' : ''}`} onClick={() => setFilter('fridge')}>Fridge</button>
                    <button className={`btn-filter freezer ${filter === 'freezer' ? 'active' : ''}`} onClick={() => setFilter('freezer')}>Freezer</button>
                    <button className={`btn-filter pantry ${filter === 'pantry' ? 'active' : ''}`} onClick={() => setFilter('pantry')}>Pantry</button>
                </div>
            </div>

            <div className="ingredients-grid">
                {filteredIngredients.length === 0 ? (
                    <div className="empty-state">
                        <p>No ingredients found. Time to go shopping!</p>
                    </div>
                ) : (
                    filteredIngredients.map(ing => {
                        const daysLeft = getDaysUntilExpiry(ing.expirationDate);
                        const status = getExpiryStatus(daysLeft);

                        return (
                            <div key={ing.id} className={`ingredient-card storage-${ing.storage}`}>
                                <div className="card-header flex-row justify-between">
                                    {getStorageIcon(ing.storage)}
                                    <button className="btn-icon delete" onClick={() => removeIngredient(ing.id)}>
                                        <Trash2 size={16} />
                                    </button>
                                </div>
                                <div className="card-body">
                                    <h3 className="item-name">{ing.name}</h3>
                                    <input
                                        type="text"
                                        className="item-qty-input mb-sm"
                                        value={ing.quantity}
                                        onChange={(e) => updateIngredient(ing.id, { quantity: e.target.value })}
                                        aria-label="Edit quantity"
                                    />
                                </div>
                                <div className={`card-footer status-${status} flex-row gap-sm`}>
                                    <Calendar size={14} />
                                    <span className="expiry-text">
                                        {daysLeft < 0 ? 'Expired' : daysLeft === 0 ? 'Expires today' : `${daysLeft} days left`}
                                    </span>
                                </div>
                            </div>
                        );
                    })
                )}
            </div>
        </div>
    );
}
