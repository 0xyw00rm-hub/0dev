/**
 * Real-time Asset Balances Updater
 * Updates Spot, Earn, and Stock Markets balances in the assets sidebar
 */

(function() {
    'use strict';

    // Check if we should run
    function shouldRunAssetUpdater() {
        if (typeof $ === 'undefined' && typeof jQuery === 'undefined') return false;
        if ($('#spot-balance').length === 0 && $('#earn-balance').length === 0 && $('#stock-markets-balance').length === 0) {
            return false;
        }
        return true;
    }

    // Fetch real-time crypto prices from Binance
    async function fetchBinancePrices(symbols) {
        if (!symbols || symbols.length === 0) return {};
        
        // Filter out USDT itself and build query
        const validSymbols = symbols.filter(s => s && s !== 'USDT');
        if (validSymbols.length === 0) return { 'USDT': 1 };
        
        const query = validSymbols.map(s => '"' + s + 'USDT"').join(',');
        
        try {
            let response = await fetch('https://api.binance.com/api/v3/ticker/price?symbols=[' + query + ']');
            if (!response.ok) {
                response = await fetch('https://api.binance.us/api/v3/ticker/price?symbols=[' + query + ']');
            }
            
            if (response.ok) {
                const prices = await response.json();
                const priceMap = { 'USDT': 1 };
                prices.forEach(function(item) {
                    const symbol = item.symbol.replace('USDT', '');
                    priceMap[symbol] = parseFloat(item.price);
                });
                return priceMap;
            }
        } catch (e) {
            console.log('Binance API error:', e);
        }
        
        return { 'USDT': 1 };
    }

    // Calculate and update Spot balance
    async function updateSpotBalance() {
        var spotElement = $('#spot-balance');
        if (spotElement.length === 0) return;
        
        try {
            // Fetch fresh balances from API
            var response = await fetch('/api/user/balances');
            if (!response.ok) {
                spotElement.text('$0.00');
                return;
            }
            
            var balances = await response.json();
            var symbols = Object.keys(balances);
            
            if (symbols.length === 0) {
                spotElement.text('$0.00');
                return;
            }
            
            // Fetch real-time prices
            var prices = await fetchBinancePrices(symbols);
            window.currentPriceMap = prices; // Save for earn balance
            
            // Calculate total
            var totalUsd = 0;
            for (var symbol in balances) {
                var balanceData = balances[symbol];
                if (balanceData && balanceData.first && prices[symbol]) {
                    var balanceStr = String(balanceData.first).replace(/,/g, '');
                    var balance = parseFloat(balanceStr);
                    if (!isNaN(balance)) {
                        totalUsd += balance * prices[symbol];
                    }
                }
            }
            
            spotElement.text('$' + totalUsd.toFixed(2));
            
            // Update main balance displays if present
            var mainBalance = $('.user_balance__section__balance').first();
            if (mainBalance.length > 0 && mainBalance.text().includes('USD')) {
                mainBalance.text(totalUsd.toFixed(2) + ' USD');
            }
            
            // Update BTC equivalent
            if (prices['BTC'] && prices['BTC'] > 0) {
                var btcVal = totalUsd / prices['BTC'];
                $('#btc-balance').text('≈ ' + btcVal.toFixed(8) + ' BTC');
            }
            
        } catch (e) {
            console.log('Error updating spot balance:', e);
            spotElement.text('$0.00');
        }
    }

    // Calculate and update Earn balance (staking/lending)
    async function updateEarnBalance() {
        var earnElement = $('#earn-balance');
        if (earnElement.length === 0) return;
        
        try {
            var response = await fetch('/api/user/lendings');
            if (!response.ok) {
                earnElement.text('$0.00');
                return;
            }
            
            var lendings = await response.json();
            
            if (!lendings || lendings.length === 0) {
                earnElement.text('$0.00');
                return;
            }
            
            // Get price map (from spot update or fetch new)
            var prices = window.currentPriceMap || {};
            var lendingSymbols = [];
            lendings.forEach(function(l) {
                if (l.coinSymbol && !prices[l.coinSymbol]) {
                    lendingSymbols.push(l.coinSymbol);
                }
            });
            
            // Fetch missing prices
            if (lendingSymbols.length > 0) {
                var newPrices = await fetchBinancePrices(lendingSymbols);
                for (var s in newPrices) {
                    prices[s] = newPrices[s];
                }
                window.currentPriceMap = prices;
            }
            
            // Calculate total (amount + realtime profit)
            var totalUsd = 0;
            lendings.forEach(function(lending) {
                var symbol = lending.coinSymbol;
                var amount = parseFloat(lending.amount) + parseFloat(lending.realtimeProfit || 0);
                if (prices[symbol] && !isNaN(amount)) {
                    totalUsd += amount * prices[symbol];
                }
            });
            
            earnElement.text('$' + totalUsd.toFixed(2));
            
        } catch (e) {
            console.log('Error updating earn balance:', e);
            earnElement.text('$0.00');
        }
    }

    // Calculate and update Stock Markets balance
    async function updateStockBalance() {
        var stockElement = $('#stock-markets-balance');
        if (stockElement.length === 0) return;
        
        try {
            var response = await fetch('/api/user/stock-balances');
            if (!response.ok) {
                stockElement.text('$0.00');
                return;
            }
            
            var data = await response.json();
            
            // Backend returns { stocks: {...}, total_usd: X }
            if (data && typeof data.total_usd !== 'undefined') {
                var totalUsd = parseFloat(data.total_usd) || 0;
                stockElement.text('$' + totalUsd.toFixed(2));
            } else {
                stockElement.text('$0.00');
            }
            
        } catch (e) {
            stockElement.text('$0.00');
        }
    }

    // Update all balances
    async function updateAllBalances() {
        try {
            await updateSpotBalance();
            await updateEarnBalance();
            await updateStockBalance();
        } catch (e) {
            console.log('Error in updateAllBalances:', e);
        }
    }

    // Initialize when DOM ready
    $(document).ready(function() {
        if (!shouldRunAssetUpdater()) return;
        
        // Show loading initially
        $('#spot-balance').text('Loading...');
        
        // First update after short delay
        setTimeout(function() {
            updateAllBalances();
        }, 1000);
        
        // Refresh every 15 seconds
        setInterval(updateAllBalances, 15000);
    });

})();
