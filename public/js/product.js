// 商品相关功能

class ProductManager {
    constructor() {
        this.searchResults = [];
        this.currentSearchKeyword = '';
        this.favorites = new Set();
        this.init();
    }

    init() {
        this.bindEvents();
        this.loadPopularProducts();
    }

    bindEvents() {
        // 搜索按钮
        document.getElementById('searchBtn')?.addEventListener('click', () => {
            this.performSearch();
        });

        // 搜索输入框回车
        document.getElementById('searchInput')?.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                this.performSearch();
            }
        });

        // 搜索建议点击
        document.querySelectorAll('.suggestion-tag').forEach(tag => {
            tag.addEventListener('click', () => {
                const keyword = tag.textContent;
                document.getElementById('searchInput').value = keyword;
                this.performSearch();
            });
        });

        // 搜索过滤器
        document.getElementById('platformFilter')?.addEventListener('change', () => {
            this.applyFilters();
        });

        document.getElementById('sortFilter')?.addEventListener('change', () => {
            this.applyFilters();
        });

        // 搜索输入防抖
        const searchInput = document.getElementById('searchInput');
        if (searchInput) {
            searchInput.addEventListener('input', debounce(() => {
                this.updateSearchSuggestions();
            }, 300));
        }
    }

    async performSearch() {
        const searchInput = document.getElementById('searchInput');
        const keyword = searchInput.value.trim();

        if (!keyword) {
            showToast('请输入搜索关键词', 'warning');
            return;
        }

        if (!authManager.isLoggedIn()) {
            showToast('请先登录', 'warning');
            authManager.showAuthModal('login');
            return;
        }

        try {
            showLoading();
            
            const filters = this.getSearchFilters();
            const response = await api.post('/product/search', {
                keyword: keyword,
                ...filters
            });
            
            if (response.success) {
                this.searchResults = response.data.products;
                this.currentSearchKeyword = keyword;
                this.displaySearchResults();
                this.switchToSearchSection();
            }
        } catch (error) {
            handleError(error, '商品搜索');
        } finally {
            hideLoading();
        }
    }

    getSearchFilters() {
        const platformFilter = document.getElementById('platformFilter');
        const sortFilter = document.getElementById('sortFilter');
        
        return {
            platform: platformFilter?.value || '',
            sortBy: sortFilter?.value || 'newest'
        };
    }

    applyFilters() {
        if (this.searchResults.length === 0) return;
        
        const filters = this.getSearchFilters();
        this.performSearch();
    }

    displaySearchResults() {
        const resultsContainer = document.getElementById('searchResults');
        if (!resultsContainer) return;

        if (this.searchResults.length === 0) {
            resultsContainer.innerHTML = `
                <div class="empty-state">
                    <p>没有找到相关商品，请尝试其他关键词</p>
                </div>
            `;
            return;
        }

        const resultsHTML = `
            <div class="search-results-header">
                <h3>搜索结果：${this.currentSearchKeyword}</h3>
                <p>找到 ${this.searchResults.length} 个商品</p>
            </div>
            <div class="products-grid">
                ${this.searchResults.map(product => this.createProductCard(product)).join('')}
            </div>
        `;

        resultsContainer.innerHTML = resultsHTML;
        
        // 绑定商品卡片事件
        this.bindProductCardEvents();
    }

    createProductCard(product) {
        const isFavorited = this.favorites.has(product.id);
        const discount = product.original_price ? 
            Math.round((1 - product.price / product.original_price) * 100) : 0;

        return `
            <div class="product-card" data-product-id="${product.id}">
                <div class="product-image-container">
                    <img src="${product.image_url || 'images/default-product.png'}" 
                         alt="${product.name}" 
                         class="product-image"
                         onerror="this.src='images/default-product.png'">
                    ${discount > 0 ? `<div class="discount-badge">-${discount}%</div>` : ''}
                    <button class="favorite-btn ${isFavorited ? 'favorited' : ''}" 
                            onclick="productManager.toggleFavorite(${product.id})">
                        ${isFavorited ? '❤️' : '🤍'}
                    </button>
                </div>
                <div class="product-info">
                    <h3 class="product-name">${product.name}</h3>
                    <div class="product-price">
                        <span class="current-price">${formatPrice(product.price)}</span>
                        ${product.original_price ? 
                            `<span class="original-price">${formatPrice(product.original_price)}</span>` : ''}
                    </div>
                    <div class="product-platform">${product.platform}</div>
                    <div class="product-actions">
                        <button class="btn btn-primary btn-small" onclick="productManager.viewProduct(${product.id})">
                            查看详情
                        </button>
                        <button class="btn btn-outline btn-small" onclick="productManager.compareProduct(${product.id})">
                            加入比价
                        </button>
                    </div>
                </div>
            </div>
        `;
    }

    bindProductCardEvents() {
        // 商品卡片点击事件
        document.querySelectorAll('.product-card').forEach(card => {
            card.addEventListener('click', (e) => {
                // 如果点击的是按钮，不触发卡片点击
                if (e.target.tagName === 'BUTTON') return;
                
                const productId = card.dataset.productId;
                this.viewProduct(productId);
            });
        });
    }

    async toggleFavorite(productId) {
        if (!authManager.isLoggedIn()) {
            showToast('请先登录', 'warning');
            authManager.showAuthModal('login');
            return;
        }

        try {
            const isFavorited = this.favorites.has(productId);
            
            if (isFavorited) {
                // 取消收藏
                await api.delete(`/product/${productId}/favorite`);
                this.favorites.delete(productId);
                showToast('已取消收藏', 'success');
            } else {
                // 添加收藏
                await api.post(`/product/${productId}/favorite`);
                this.favorites.add(productId);
                showToast('已添加到收藏', 'success');
            }
            
            // 更新UI
            this.updateFavoriteButton(productId, !isFavorited);
            
            // 更新收藏数量
            await authManager.updateProfileInfo();
            
        } catch (error) {
            handleError(error, '收藏操作');
        }
    }

    updateFavoriteButton(productId, isFavorited) {
        const button = document.querySelector(`[onclick="productManager.toggleFavorite(${productId})"]`);
        if (button) {
            button.textContent = isFavorited ? '❤️' : '🤍';
            button.classList.toggle('favorited', isFavorited);
        }
    }

    async viewProduct(productId) {
        try {
            const response = await api.get(`/product/${productId}`);
            
            if (response.success) {
                this.showProductDetail(response.data);
            }
        } catch (error) {
            handleError(error, '获取商品详情');
        }
    }

    showProductDetail(product) {
        const modalHTML = `
            <div id="productDetailModal" class="modal">
                <div class="modal-content product-detail-modal">
                    <span class="close" onclick="this.parentElement.parentElement.remove()">&times;</span>
                    <div class="product-detail">
                        <div class="product-detail-image">
                            <img src="${product.image_url || 'images/default-product.png'}" 
                                 alt="${product.name}" 
                                 onerror="this.src='images/default-product.png'">
                        </div>
                        <div class="product-detail-info">
                            <h2>${product.name}</h2>
                            <div class="product-detail-price">
                                <span class="current-price">${formatPrice(product.price)}</span>
                                ${product.original_price ? 
                                    `<span class="original-price">${formatPrice(product.original_price)}</span>` : ''}
                            </div>
                            <div class="product-detail-platform">平台：${product.platform}</div>
                            ${product.description ? 
                                `<div class="product-detail-description">${product.description}</div>` : ''}
                            <div class="product-detail-actions">
                                <button class="btn btn-primary" onclick="productManager.toggleFavorite(${product.id})">
                                    ${this.favorites.has(product.id) ? '❤️ 已收藏' : '🤍 收藏'}
                                </button>
                                <button class="btn btn-outline" onclick="productManager.compareProduct(${product.id})">
                                    加入比价
                                </button>
                                <a href="${product.url}" target="_blank" class="btn btn-primary">
                                    前往购买
                                </a>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `;

        document.body.insertAdjacentHTML('beforeend', modalHTML);
        
        const modal = document.getElementById('productDetailModal');
        modal.style.display = 'block';
    }

    compareProduct(productId) {
        const product = this.searchResults.find(p => p.id == productId);
        if (!product) return;

        // 添加到比价列表
        this.addToCompare(product);
        showToast('已添加到比价列表', 'success');
    }

    addToCompare(product) {
        // 这里可以实现比价功能
        console.log('添加到比价:', product);
    }

    async loadPopularProducts() {
        try {
            const response = await api.get('/product/list?limit=8');
            
            if (response.success) {
                this.displayPopularProducts(response.data.products);
            }
        } catch (error) {
            console.error('加载热门商品失败:', error);
        }
    }

    displayPopularProducts(products) {
        const container = document.getElementById('popularProductsList');
        if (!container) return;

        const productsHTML = products.map(product => this.createProductCard(product)).join('');
        container.innerHTML = productsHTML;
        
        // 绑定事件
        this.bindProductCardEvents();
    }

    async updateSearchSuggestions() {
        const keyword = document.getElementById('searchInput').value.trim();
        
        if (keyword.length < 2) return;

        try {
            const response = await api.get('/product/search/popular');
            
            if (response.success) {
                this.displaySearchSuggestions(response.data, keyword);
            }
        } catch (error) {
            console.error('更新搜索建议失败:', error);
        }
    }

    displaySearchSuggestions(suggestions, keyword) {
        const container = document.getElementById('searchSuggestions');
        if (!container) return;

        const filteredSuggestions = suggestions
            .filter(s => s.keyword.toLowerCase().includes(keyword.toLowerCase()))
            .slice(0, 5);

        if (filteredSuggestions.length === 0) return;

        const suggestionsHTML = filteredSuggestions.map(s => 
            `<span class="suggestion-tag" onclick="document.getElementById('searchInput').value='${s.keyword}'; productManager.performSearch();">${s.keyword}</span>`
        ).join('');

        container.innerHTML = suggestionsHTML;
    }

    switchToSearchSection() {
        authManager.switchSection('search');
    }

    async loadFavorites() {
        if (!authManager.isLoggedIn()) return;

        try {
            const response = await api.get('/product/favorites/list');
            
            if (response.success) {
                this.displayFavorites(response.data);
            }
        } catch (error) {
            console.error('加载收藏列表失败:', error);
        }
    }

    displayFavorites(favorites) {
        // 这里可以显示收藏列表
        console.log('收藏列表:', favorites);
    }

    async getSearchHistory() {
        if (!authManager.isLoggedIn()) return [];

        try {
            const response = await api.get('/product/search/history');
            return response.data;
        } catch (error) {
            console.error('获取搜索历史失败:', error);
            return [];
        }
    }
}

// 创建全局商品管理器实例
const productManager = new ProductManager();

// 导出供其他模块使用
window.productManager = productManager;
