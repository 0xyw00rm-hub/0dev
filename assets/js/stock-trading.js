var pair_one = $("#one_pair").val().toLowerCase();
var pair_two = $("#two_pair").val().toLowerCase();

var terminal_crypto = pair_one.toUpperCase();

// ============================================
// MARKET HOURS DETECTION (US Stock Market)
// ============================================
// Market Hours: 9:30 AM - 4:00 PM Eastern Time (Mon-Fri)
// Pre-Market: 4:00 AM - 9:30 AM ET
// After-Hours: 4:00 PM - 8:00 PM ET

function getMarketStatus() {
    const now = new Date();
    
    // Convert to Eastern Time
    const etOptions = { timeZone: 'America/New_York', hour: 'numeric', minute: 'numeric', hour12: false };
    const etTimeStr = now.toLocaleString('en-US', etOptions);
    const [hours, minutes] = etTimeStr.split(':').map(Number);
    const currentMinutes = hours * 60 + minutes;
    
    // Get day of week in ET
    const etDayOptions = { timeZone: 'America/New_York', weekday: 'short' };
    const dayET = now.toLocaleString('en-US', etDayOptions);
    
    const isWeekend = (dayET === 'Sat' || dayET === 'Sun');
    
    // Market times in minutes from midnight
    const preMarketOpen = 4 * 60;      // 4:00 AM
    const marketOpen = 9 * 60 + 30;    // 9:30 AM
    const marketClose = 16 * 60;       // 4:00 PM
    const afterHoursClose = 20 * 60;   // 8:00 PM
    
    if (isWeekend) {
        return { status: 'closed', label: 'Weekend', color: '#6B7081', canTrade: false };
    }
    
    if (currentMinutes >= marketOpen && currentMinutes < marketClose) {
        return { status: 'open', label: 'Market Open', color: '#03a66d', canTrade: true };
    } else if (currentMinutes >= preMarketOpen && currentMinutes < marketOpen) {
        return { status: 'premarket', label: 'Pre-Market', color: '#ffc014', canTrade: true };
    } else if (currentMinutes >= marketClose && currentMinutes < afterHoursClose) {
        return { status: 'afterhours', label: 'After-Hours', color: '#f0b90b', canTrade: true };
    } else {
        return { status: 'closed', label: 'Market Closed', color: '#F6465D', canTrade: false };
    }
}

function getNextMarketOpen() {
    const now = new Date();
    const etOptions = { timeZone: 'America/New_York' };
    
    // Find next weekday 9:30 AM ET
    let next = new Date(now);
    next.setHours(9, 30, 0, 0);
    
    // If already past 9:30 today or weekend, move to next day
    const dayET = now.toLocaleString('en-US', { timeZone: 'America/New_York', weekday: 'short' });
    const hourET = parseInt(now.toLocaleString('en-US', { timeZone: 'America/New_York', hour: 'numeric', hour12: false }));
    
    if (hourET >= 9 || dayET === 'Sat' || dayET === 'Sun') {
        next.setDate(next.getDate() + 1);
    }
    
    // Skip weekends
    while (next.getDay() === 0 || next.getDay() === 6) {
        next.setDate(next.getDate() + 1);
    }
    
    return next.toLocaleString('en-US', { 
        weekday: 'short', 
        month: 'short', 
        day: 'numeric', 
        hour: 'numeric', 
        minute: '2-digit',
        hour12: true,
        timeZone: 'America/New_York'
    }) + ' ET';
}

function updateMarketStatusUI() {
    const status = getMarketStatus();
    const badge = $('#market-status-badge');
    const overlay = $('#market-closed-overlay');
    
    badge.html(status.label);
    badge.css({
        'background': status.color + '22',
        'color': status.color,
        'border': '1px solid ' + status.color
    });
    
    if (status.status === 'closed') {
        overlay.show();
        $('#next-session-time').text(getNextMarketOpen());
    } else {
        overlay.hide();
    }
    
    return status;
}

// Store cached order book to use when market is closed
var cachedOrderBook = null;
var lastOrderBookPrice = 0;

$.ajax({
    url: "../api/user/stock-trading",
    type: "POST",
    contentType: 'application/json; charset=UTF-8',
    data: JSON.stringify({
        action: "TIME_DIFFERENCE",
        time: Math.floor(Date.now() / 1000)
    }),
    success: function (response) {
        fetchStockDataAndLoad(Number(response));
    }
});

var pair_price = 0;
var domain = "stocks"; // Set domain to "stocks" for stock trading page

function fetchStockDataAndLoad(timeDiff) {
    // Fetch initial stock price
    if (domain === "stocks") {
        let pairs_value = $("#pairs").val(); // Get it from DOM
        let stockSymbol = pairs_value.split("_")[0].toUpperCase();
        $.ajax({
            url: "../api/user/stock-trading",
            type: "POST",
            contentType: 'application/json; charset=UTF-8',
            data: JSON.stringify({
                action: "GET_PRICE",
                stock: stockSymbol
            }),
            success: function (response) {
                let price = parseFloat(response);
                if (!isNaN(price) && price > 0) {
                    pair_price = price;
                    let fixed_price = price > 1 ? price.toFixed(2) : price.toFixed(6);
                    $("#aj_live_new_price_block_2").html("$" + fixed_price);
                    $("#aj_live_new_price_block_1").html(fixed_price);
                    $("#currency_in_list_" + stockSymbol).html(fixed_price);
                }
            }
        });
    }
    load("stocks", timeDiff);
}

function preloaderFadeOutInit() {
    $('.preloader').fadeOut('slow');
    $('body').attr('class', '');
}

jQuery(window).on('load', function () {
    (function ($) {
        preloaderFadeOutInit();
    })(jQuery);
});

$(document).ready(function () {
    $("#search_pairs").keyup(function () {
        _this = this;

        $.each($(".coins__item"), function () {
            if ($(this).text().toLowerCase().indexOf($(_this).val().toLowerCase()) === -1) {
                $(this).hide();
            } else {
                $(this).show();
            }
        });
    });
});

// Helper function to load orders using GET (matching crypto pattern)
function loadOrdersTable(action, targetElement) {
    $.ajax({
        url: "../api/user/stock-trading?action=" + action,
        type: "GET",
        success: function(response) {
            $(targetElement).html(response);
        },
        error: function() {
            $(targetElement).html("");
        }
    });
}

function load(domain, timeDiff) {
    console.log("🔄 STOCK TRADING JS LOADED - Version 5.0 (Tight Order Book Spreads)"); // Cache buster
    
    // Load orders using POST (endpoint requires POST, not GET)
    loadOrdersTable("GET_OPEN_ORDERS", "#orders_table");
    loadOrdersTable("GET_HISTORY_ORDERS", "#orders_history");

    let pairs_value = $("#pairs").val();
    let pairss_one = $("#one_pair").val();
    let pairss_two = $("#two_pair").val();
    let new_pairs = pairss_one + "_" + pairss_two;

    const stable_pump_percent = parseFloat($("#stable_pump_percent").val());
    let fast_pumps_json = document.getElementById('fast_pumps_json').textContent;
    fast_pumps_json = fast_pumps_json.length > 0 ? JSON.parse(fast_pumps_json) : "";
    let fast_pumps_active = document.getElementById('fast_pumps_active_json').textContent;
    fast_pumps_active = fast_pumps_active.length > 0 ? JSON.parse(fast_pumps_active) : 0;
    let fast_pumps_end_time = Number($("#fast_pumps_end_time").val());
    if (fast_pumps_end_time > 0) {
        fast_pumps_end_time = fast_pumps_end_time + timeDiff;
    }

//end my

    function addCommas(nStr) {
        nStr += '';
        x = nStr.split('.');
        x1 = x[0];
        x2 = x.length > 1 ? '.' + x[1] : '';
        var rgx = /(\d+)(\d{3})/;
        while (rgx.test(x1)) {
            x1 = x1.replace(rgx, '$1' + ',' + '$2');
        }
        return x1 + x2;
    }

    var tv_chart_height = $(".center-top-ghTgp").height();

    const chartPropeties = {
        // width: 850,
        height: tv_chart_height,
        timeScale: {
            timeVisible: true,
            secondVisible: true
        },
        localization: {
            priceFormatter: price => {
                if (price > 100) {
                    return parseFloat(price).toFixed(2);
                }
                if (price > 1 && price < 100) {
                    return parseFloat(price).toFixed(4);
                }
                if (price <= 1 && price > 0.001) {
                    return parseFloat(price).toFixed(5);
                }
                if (price < 0.001) {
                    return parseFloat(price).toFixed(8);
                }
            }
        }
    }

    const domElement = document.querySelector('#tvchart');
    const chart = LightweightCharts.createChart(domElement, chartPropeties);
    const candleSeries = chart.addCandlestickSeries();
    var volumeSeries = chart.addHistogramSeries({
        priceFormat: {
            type: 'volume',
        },
        priceScaleId: '',
        scaleMargins: {
            top: 0.8,
            bottom: 0.01,
        },
    });

    //1m 3m 5m 15m 30m 1h 2h 4h 6h 8h 12h 1d 3d 1w 1M

    var symbol = document.querySelector('#var_for_chart').getAttribute('symbol')
    var customSymbol = document.querySelector('#var_for_chart').getAttribute('customSymbol')

    if (customSymbol == '') {
        customSymbol = symbol
    } else {
        symbol = document.querySelector('#var_for_chart').getAttribute('customSymbol')
        customSymbol = document.querySelector('#var_for_chart').getAttribute('symbol')
    }

    var pairs_for_ajax = $("#get_pairs_for_js").val();

//start my
//todo: time
    function get_percent(data) {
        let price = data + (data * stable_pump_percent);
        if (fast_pumps_active && fast_pumps_active !== 0 && fast_pumps_active.length > 0) {
            for (let fastPumpsActiveElement of fast_pumps_active) {
                price = price + (price * fastPumpsActiveElement);
            }
        }
        return price;
    }

    function get_stable_percent(data) {
        return data + (data * stable_pump_percent);
    }

    function updateTradingBalance() {
        $.ajax({
            url: "../api/user/stock-trading",
            type: "POST",
            contentType: "application/json",
            data: JSON.stringify({
                action: "GET_TRADING_BALANCE",
                stock: terminal_crypto
            }),
            success: function (response) {
                const json = JSON.parse(response);

                var stock_balance = json['stock_balance'];

                var my_balance = parseFloat(json['my_balance']);
                my_balance = fixNumber(my_balance, 2);

                $("#sell_available").html(stock_balance);
                $("#sell_available2").html(stock_balance);
                $("#sell_available3").html(stock_balance);
                $("#buy_available").html(my_balance);
                $("#buy_available2").html(my_balance);
                $("#buy_available3").html(my_balance);
                $("#usd_balance").val(my_balance <= 0 ? '0.00' : my_balance);
            }
        });
    }

    function findKlinePumpPercent(openTime, closeTime) {
        if (fast_pumps_json !== 'null' && fast_pumps_json != null && typeof fast_pumps_json !== "undefined") {
            for (let pump of fast_pumps_json) {
                let pumpTime = pump["time"] + timeDiff;
                if (pumpTime >= openTime && pumpTime <= closeTime) {
                    return parseFloat(pump["percent"]);
                }
            }
        }
        return 0;
    }

    function fixNumber(number, decimalPlaces) {
        var stringNumber = number.toString();

        var decimalPosition = stringNumber.indexOf('.');

        if (decimalPosition !== -1) {
            stringNumber = stringNumber.slice(0, decimalPosition + 1 + decimalPlaces);
        }

        var truncatedNumber = parseFloat(stringNumber);

        if (isNaN(truncatedNumber) || !isFinite(truncatedNumber) || number.toString().toLowerCase().includes('e-')) {
            truncatedNumber = 0;
        }

        return truncatedNumber;
    }

    var cdata = [];

    function fetchData(callback) {
        // Stocks - fetch real historical data from backend with manipulation
        if (domain === "stocks") {
            let stockSymbol = pairs_value.split("_")[0].toUpperCase();
            console.log("📈 Fetching historical data for " + stockSymbol);
            
            // Fetch real historical data from backend
            $.ajax({
                url: "../api/user/stock-trading",
                type: "POST",
                contentType: 'application/json; charset=UTF-8',
                data: JSON.stringify({
                    action: "GET_HISTORICAL_DATA",
                    symbol: stockSymbol,
                    interval: "1min"
                }),
                success: function (response) {
                    try {
                        let json = JSON.parse(response);
                        console.log("✓ Received " + json.length + " historical data points");
                        
                        let oldKline = -77777;
                        cdata = []; // Reset chart data
                        
                        for (let i = 0; i < json.length; i++) {
                            let kline = json[i];
                            let openTime = Math.floor(new Number(kline[0]) / 1000);
                            let closeTime = Math.floor(new Number(kline[6]) / 1000);
                            
                            // Apply stable pump and fast pumps manipulation (same as crypto)
                            let open = get_stable_percent(parseFloat(kline[1]));
                            let close = get_stable_percent(parseFloat(kline[4]));
                            let high = get_stable_percent(parseFloat(kline[2]));
                            let low = get_stable_percent(parseFloat(kline[3]));
                            let volume = get_stable_percent(parseFloat(kline[5]));
                            
                            // Apply fast pumps if active (same logic as crypto)
                            let currentKline = findKlinePumpPercent(openTime, closeTime);
                            if (currentKline !== 0) {
                                if (oldKline === -77777) {
                                    close = close + (close * currentKline);
                                } else {
                                    let nextKline = -77777;
                                    if (i < json.length - 1) {
                                        nextKline = findKlinePumpPercent(Math.floor(new Number(json[i + 1][0]) / 1000), Math.floor(new Number(json[i + 1][6]) / 1000));
                                    }
                                    if (nextKline === 0) {
                                        open = (i > 0 && cdata[i - 1]) ? cdata[i - 1].close : open;
                                        low = low + (low * currentKline);
                                    } else {
                                        open = (i > 0 && cdata[i - 1]) ? cdata[i - 1].close : open;
                                        low = open;
                                        if (i === 0) {
                                            close = close + (close * currentKline);
                                        } else {
                                            close = (cdata[i - 1]) ? cdata[i - 1].close : close;
                                            close = close + (close * currentKline);
                                        }
                                        high = close;
                                    }
                                }
                                oldKline = currentKline;
                            } else {
                                oldKline = -77777;
                            }
                            
                            cdata.push({
                                time: openTime,
                                open: open,
                                high: high,
                                low: low,
                                close: close,
                                volume: volume
                            });
                        }
                        
                        console.log("✓ Processed " + cdata.length + " chart data points with manipulation");
                        callback(cdata);
                    } catch (e) {
                        console.error("Error parsing historical data:", e);
                        callback([]);
                    }
                },
                error: function(xhr, status, error) {
                    console.error("Error fetching historical data:", error);
                    callback([]);
                }
            });
            return;
        }
        
        // Fallback for non-stock pairs (should not execute)
        callback([]);
    }

    // Fetch and update order book - SYNCED WITH CHART PRICE + MARKET HOURS AWARE
    function updateOrderBook() {
        if (domain !== "stocks") return;
        
        // Check market status first
        const marketStatus = updateMarketStatusUI();
        
        let pairs_value = $("#pairs").val();
        let stockSymbol = pairs_value.split("_")[0].toUpperCase();
        
        // Use the CURRENT pair_price from chart for accurate order book
        let currentPrice = pair_price;
        if (currentPrice <= 0) {
            console.log("⏳ Waiting for price data...");
            return;
        }
        
        // If market is closed and we have cached data, show frozen order book
        if (marketStatus.status === 'closed' && cachedOrderBook && lastOrderBookPrice === currentPrice) {
            console.log("💤 Market closed - showing cached order book");
            return; // Don't update, keep showing cached data
        }
        
        console.log("📦 Generating order book for " + stockSymbol + " @ $" + currentPrice.toFixed(2));
        
        // Generate order book CLIENT-SIDE using actual price for perfect sync
        generateOrderBookFromPrice(currentPrice, stockSymbol, marketStatus);
    }
    
    // Generate realistic order book based on actual chart price
    function generateOrderBookFromPrice(price, symbol, marketStatus) {
        // Cache the current price
        lastOrderBookPrice = price;
        
        // Calculate TIGHT spread based on stock price (like real exchanges)
        // Real spreads: AAPL ~$0.01, high-priced stocks ~$0.05-0.10
        let tickSize = price > 500 ? 0.05 : (price > 100 ? 0.01 : 0.005);
        
        // Reduce activity when market is in pre/after hours
        let activityMultiplier = 1.0;
        if (marketStatus.status === 'premarket' || marketStatus.status === 'afterhours') {
            activityMultiplier = 0.3; // Lower volume during extended hours
            tickSize *= 2; // Wider spreads
        }
        
        let asks = [];
        let bids = [];
        
        // Generate asks (sell orders) - tight spread starting just above current price
        // Best ask is just 1-2 cents above current price
        let askPrice = price + tickSize * (0.5 + Math.random() * 0.5);
        for (let i = 0; i < 12; i++) {
            // Small random tick increment (1-3 ticks per level)
            let priceStep = tickSize * (1 + Math.random() * 2);
            if (i > 0) askPrice += priceStep;
            
            // More realistic quantity distribution
            let baseQty = 50 + Math.random() * 150;
            if (Math.random() < 0.15) baseQty *= (2 + Math.random() * 2); // Occasional large order
            if (Math.random() < 0.05) baseQty *= 4; // Rare whale order
            baseQty *= activityMultiplier;
            
            asks.push({ price: askPrice, qty: Math.round(baseQty) });
        }
        
        // Generate bids (buy orders) - tight spread starting just below current price
        // Best bid is just 1-2 cents below current price
        let bidPrice = price - tickSize * (0.5 + Math.random() * 0.5);
        for (let i = 0; i < 12; i++) {
            // Small random tick decrement (1-3 ticks per level)
            let priceStep = tickSize * (1 + Math.random() * 2);
            if (i > 0) bidPrice -= priceStep;
            
            let baseQty = 50 + Math.random() * 150;
            if (Math.random() < 0.15) baseQty *= (2 + Math.random() * 2);
            if (Math.random() < 0.05) baseQty *= 4;
            baseQty *= activityMultiplier;
            
            bids.push({ price: bidPrice, qty: Math.round(baseQty) });
        }
        
        // Cache for when market closes
        cachedOrderBook = { asks, bids };
        
        // Render order book
        renderOrderBook(asks, bids, price);
    }
    
    function renderOrderBook(asks, bids, currentPrice) {
        $('#order_sell_div').empty();
        $('#order_buy_div').empty();
        
        // Calculate max total for depth visualization
        let maxAskTotal = 0, maxBidTotal = 0;
        asks.forEach(a => maxAskTotal += a.price * a.qty);
        bids.forEach(b => maxBidTotal += b.price * b.qty);
        
        let runningAskTotal = 0;
        // Asks (red) - show in REVERSE order so closest to price is at bottom
        for (let i = asks.length - 1; i >= 0; i--) {
            let ask = asks[i];
            runningAskTotal += ask.price * ask.qty;
            let depthWidth = Math.min(95, (runningAskTotal / maxAskTotal) * 100);
            
            let priceStr = ask.price > 10 ? ask.price.toFixed(2) : ask.price.toFixed(4);
            let qtyStr = ask.qty > 10 ? ask.qty.toFixed(2) : ask.qty.toFixed(4);
            let totalStr = (ask.price * ask.qty).toFixed(2);
            
            let html = `<div class="book__item red_tr">
                <div class="book__item-fill" style="width: ${depthWidth}%;"></div>
                <div class="book__item-price">${priceStr}</div>
                <div class="book__item-size">${qtyStr}</div>
                <div class="book__item-sum">${totalStr}</div>
            </div>`;
            $('#order_sell_div').append(html);
        }
        
        let runningBidTotal = 0;
        // Bids (green)
        for (let i = 0; i < bids.length; i++) {
            let bid = bids[i];
            runningBidTotal += bid.price * bid.qty;
            let depthWidth = Math.min(95, (runningBidTotal / maxBidTotal) * 100);
            
            let priceStr = bid.price > 10 ? bid.price.toFixed(2) : bid.price.toFixed(4);
            let qtyStr = bid.qty > 10 ? bid.qty.toFixed(2) : bid.qty.toFixed(4);
            let totalStr = (bid.price * bid.qty).toFixed(2);
            
            let html = `<div class="book__item green_tr">
                <div class="book__item-fill" style="width: ${depthWidth}%;"></div>
                <div class="book__item-price">${priceStr}</div>
                <div class="book__item-size">${qtyStr}</div>
                <div class="book__item-sum">${totalStr}</div>
            </div>`;
            $('#order_buy_div').append(html);
        }
        
        // Calculate and display spread
        if (asks.length > 0 && bids.length > 0) {
            let bestAsk = asks[0].price;
            let bestBid = bids[0].price;
            let spreadDollar = (bestAsk - bestBid).toFixed(2);
            let spreadPercent = ((bestAsk - bestBid) / currentPrice * 100).toFixed(3);
            $('#spread-value').text('$' + spreadDollar + ' (' + spreadPercent + '%)');
        }
        
        console.log("✅ Order book rendered - synced to $" + currentPrice.toFixed(2));
    }
    
    // ============================================
    // STOCK RECENT TRADES - MARKET HOURS AWARE
    // ============================================
    var recentTradesInitialized = false;
    var recentTradeId = 1;
    var lastRecentTradeTime = Date.now();
    
    function initStockRecentTrades() {
        if (domain !== "stocks" || recentTradesInitialized) return;
        recentTradesInitialized = true;
        
        // Generate initial trades
        generateInitialTrades();
        
        // Add new trades periodically (market hours aware)
        setInterval(function() {
            const marketStatus = getMarketStatus();
            
            // Different activity levels based on market status
            if (marketStatus.status === 'closed') {
                return; // No new trades when market is closed
            }
            
            let tradeFrequency = 3000; // Normal: every 3 seconds
            if (marketStatus.status === 'premarket' || marketStatus.status === 'afterhours') {
                tradeFrequency = 8000; // Extended hours: every 8 seconds
            }
            
            // Only add trade if enough time has passed
            if (Date.now() - lastRecentTradeTime >= tradeFrequency) {
                addRecentTrade();
                lastRecentTradeTime = Date.now();
            }
        }, 1000);
    }
    
    function generateInitialTrades() {
        if (pair_price <= 0) {
            setTimeout(generateInitialTrades, 500);
            return;
        }
        
        const marketStatus = getMarketStatus();
        $('#recent_orders').empty();
        
        // Generate 15-20 initial trades
        let tradesCount = marketStatus.status === 'closed' ? 8 : 18;
        let currentPrice = pair_price;
        
        for (let i = 0; i < tradesCount; i++) {
            // Simulate past times (most recent first)
            let minutesAgo = i * (marketStatus.status === 'closed' ? 15 : 2) + Math.floor(Math.random() * 3);
            let tradeTime = new Date(Date.now() - minutesAgo * 60000);
            
            // Price variation (±0.2% from current)
            let priceVariation = (Math.random() - 0.5) * 0.004;
            let tradePrice = currentPrice * (1 + priceVariation);
            
            // Random quantity with realistic distribution
            let qty = 5 + Math.random() * 50;
            if (Math.random() < 0.15) qty *= (2 + Math.random() * 3);
            if (marketStatus.status !== 'open') qty *= 0.4;
            
            let isBuy = Math.random() > 0.5;
            
            addTradeToDOM(tradePrice, qty, tradeTime, isBuy, false);
        }
    }
    
    function addRecentTrade() {
        if (pair_price <= 0) return;
        
        let currentPrice = pair_price;
        let priceVariation = (Math.random() - 0.5) * 0.002;
        let tradePrice = currentPrice * (1 + priceVariation);
        
        let qty = 5 + Math.random() * 50;
        if (Math.random() < 0.1) qty *= 3;
        
        let isBuy = Math.random() > 0.48; // Slightly more sells for realism
        
        addTradeToDOM(tradePrice, qty, new Date(), isBuy, true);
        
        // Remove oldest trade if too many
        let trades = $('#recent_orders').children();
        if (trades.length > 25) {
            trades.last().remove();
        }
    }
    
    function addTradeToDOM(price, qty, time, isBuy, prepend) {
        let priceStr = price > 10 ? price.toFixed(2) : price.toFixed(4);
        let qtyStr = qty > 10 ? qty.toFixed(2) : qty.toFixed(4);
        let timeStr = time.getHours().toString().padStart(2, '0') + ':' + 
                      time.getMinutes().toString().padStart(2, '0') + ':' +
                      time.getSeconds().toString().padStart(2, '0');
        
        let html = `<div class="trades__item ${isBuy ? 'buy' : 'sell'}" id="recent_tr_${recentTradeId++}">
            <div class="trades__item-price">${priceStr}</div>
            <div class="trades__item-size">${qtyStr}</div>
            <div class="trades__item-time">${timeStr}</div>
        </div>`;
        
        if (prepend) {
            $('#recent_orders').prepend(html);
            // Update "Last Trade" timestamp
            $('#last-trade-time').text('Last: ' + timeStr);
        } else {
            $('#recent_orders').append(html);
        }
    }

    // Update real-time stock price every 5 seconds
    function updateRealTimePrice() {
        if (domain !== "stocks") return;
        
        let pairs_value = $("#pairs").val();
        let stockSymbol = pairs_value.split("_")[0].toUpperCase();
        
        $.ajax({
            url: "../api/user/stock-trading",
            type: "POST",
            contentType: 'application/json; charset=UTF-8',
            data: JSON.stringify({
                action: "GET_PRICE",
                stock: stockSymbol
            }),
            success: function (response) {
                let price = parseFloat(response);
                if (!isNaN(price) && price > 0) {
                    // Apply manipulation
                    price = get_percent(price);
                    
                    // Update displayed price
                    let fixed_price = price > 1 ? price.toFixed(2) : price.toFixed(6);
                    $("#aj_live_new_price_block_2").html("$" + fixed_price);
                    $("#aj_live_new_price_block_1").html(fixed_price);
                    $("#currency_in_list_" + stockSymbol).html(fixed_price);
                    
                    // Update pair_price global variable
                    pair_price = price;
                }
            }
        });
    }

    // OLD CRYPTO CODE REMOVED - Stock trading uses backend API instead of Binance
    // The fetchData() function above (line 256) handles all data fetching for stocks

    fetchData(function(cdata) {
        // Ensure cdata is an array
        if (!cdata || !Array.isArray(cdata)) {
            cdata = [];
        }
        
        // Set chart data (empty array is OK for stocks)
        candleSeries.setData(cdata);
        
        // For stocks with empty cdata, we'll still set up price polling
        if (cdata.length === 0 && domain !== "stocks") {
            console.warn('No chart data available');
            volumeSeries.setData([]);
            return;
        }
        
        // If we have data, process it normally
        if (cdata.length > 0) {
            const volume_data = cdata.map(d => {
                if (parseFloat(d['open']) < parseFloat(d['close'])) {
                    clr = '#04B500'; //green
                } else {
                    clr = '#FF3300'; // red
                }
                time = d['time'];
                return {time, value: parseFloat(d['volume']), color: clr}
            });

            //log(volume_data)
            volumeSeries.setData(volume_data);
        } else {
            // Empty cdata - set empty volume series
            volumeSeries.setData([]);
        }

        //UPDATE PRICE FROM LEFT, STAT PRICE AND BEST PRICE
        if (cdata && cdata.length > 0 && cdata[cdata.length - 1] && cdata[cdata.length - 1]['close']) {
            const lastClose = cdata[cdata.length - 1]['close'];
            if (lastClose > 100) {
                priceUpdate = parseFloat(lastClose).toFixed(2);
            } else if (lastClose >= 1 && lastClose < 100) {
                priceUpdate = parseFloat(lastClose).toFixed(4);
            } else if (lastClose < 1 && lastClose > 0.001) {
                priceUpdate = parseFloat(lastClose).toFixed(5);
            } else if (lastClose < 0.001) {
                priceUpdate = parseFloat(lastClose).toFixed(8);
            }
        }

        chart.applyOptions({
            watermark: {
                color: '#1f2226',
                visible: true,
                text: "     ",
                fontSize: 50,
                fontWeight: 'bold',
                horzAlign: 'center',
                vertAlign: 'center',
            },
            layout: {
                backgroundColor: 'white',
                textColor: '#515964',
                fontSize: 12,
                fontFamily: 'Roboto-Regular, sans-serif',
            },
            grid: {
                vertLines: {
                    color: '#1d2127',
                    style: 1,
                    visible: true,
                },
                horzLines: {
                    color: '#1d2127',
                    style: 1,
                    visible: true,
                },
            },
            localization: {
                locale: 'en-US',
            },
            crosshair: {
                vertLine: {
                    color: '#767f8b',
                    width: 0.5,
                    style: 1,
                    visible: true,
                    labelVisible: true,
                },
                horzLine: {
                    color: '#767f8b',
                    width: 0.5,
                    style: 0,
                    visible: true,
                    labelVisible: true,
                },
                mode: 3,
            },
        });

        // Initialize WebSocket and price update mechanism AFTER cdata is populated
        setupPriceUpdates();
    });

    function setupPriceUpdates() {
        var his_close = '';
        var his_edited = 'false';

        var soc_his_time = 0;
        var new_fix_time = 0;
        var last_currency_price = 0;

        // Stocks don't use Binance WebSocket - use polling instead
        if (domain === "stocks") {
            // Initialize oldClosePrice from cdata if available, otherwise fetch from backend
            let oldClosePrice = (cdata && cdata.length > 0 && cdata[cdata.length - 1] && cdata[cdata.length - 1].close) 
                ? cdata[cdata.length - 1].close 
                : 0;
            
            // If cdata is empty, fetch initial price
            if (oldClosePrice === 0) {
                let stockSymbol = pairs_value.split("_")[0].toUpperCase();
                $.ajax({
                    url: "../api/user/stock-trading",
                    type: "POST",
                    contentType: 'application/json; charset=UTF-8',
                    data: JSON.stringify({
                        action: "GET_PRICE",
                        stock: stockSymbol
                    }),
                    success: function (response) {
                        let price = parseFloat(response);
                        if (!isNaN(price) && price > 0) {
                            oldClosePrice = price;
                            pair_price = price;
                            let priceFormatted = price > 1 ? price.toFixed(2) : price.toFixed(6);
                            $("#aj_live_new_price_block_2").html("$" + priceFormatted);
                            $("#aj_live_new_price_block_1").html(priceFormatted);
                        }
                    }
                });
            } else {
                pair_price = oldClosePrice;
            }
            
            // Poll for stock price updates every 5 seconds
            setInterval(function() {
                let stockSymbol = pairs_value.split("_")[0].toUpperCase();
                $.ajax({
                    url: "../api/user/stock-trading",
                    type: "POST",
                    contentType: 'application/json; charset=UTF-8',
                    data: JSON.stringify({
                        action: "GET_PRICE",
                        stock: stockSymbol
                    }),
                    success: function (response) {
                        let price = parseFloat(response);
                        if (!isNaN(price) && price > 0) {
                            // Update price display
                            let priceFormatted = price > 1 ? price.toFixed(2) : price.toFixed(6);
                            $("#aj_live_new_price_block_2").html("$" + priceFormatted);
                            $("#aj_live_new_price_block_1").html(priceFormatted);
                            $("#currency_in_list_" + stockSymbol).html(priceFormatted);
                            
                            // Update pair_price
                            let up = pair_price <= price;
                            pair_price = price;
                            
                            // Update color
                            $("#aj_live_new_price_block_1").css('color', up ? '#03a66d' : '#F6465D');
                            $("#price-svg").attr('src', up ? '../assets/img/trading/arrow-up.svg' : '../assets/img/trading/arrow-down.svg');
                            
                            // Update price block
                            if (last_currency_price < pair_price || last_currency_price === 0) {
                                $("#price_block_minus_plus").removeClass("order__info-price-minus").addClass("order__info-price-plus");
                            } else {
                                $("#price_block_minus_plus").removeClass("order__info-price-plus").addClass("order__info-price-minus");
                            }
                            
                            last_currency_price = pair_price;
                            oldClosePrice = price;
                            
                            // Update balances
                            updateBuyAvailable(false);
                            updateSellAvailable(false);
                        }
                    }
                });
            }, 5000); // Update every 5 seconds
        }
        
        // WebSocket setup for crypto only (skip for stocks)
        if (domain !== "stocks") {
        wsLiveChart = new WebSocket('wss://stream.' + domain + ':9443/ws/' + symbol.toLowerCase() + '@kline_1m');
        wsLiveChart.onopen = function () {
        };

        let oldClosePrice = (cdata && cdata.length > 0 && cdata[cdata.length - 1]) ? cdata[cdata.length - 1].close : 0;

        wsLiveChart.onmessage = function (onmessage) {
            let resp_socket = JSON.parse(onmessage.data);

            let time = Math.floor(resp_socket.k.t / 1000);
            let closeTime = Math.floor(resp_socket.k.T / 1000);

            $.ajax({
                url: "../api/user/stock-trading",
                type: "POST",
                contentType: 'application/json; charset=UTF-8',
                data: JSON.stringify({
                    action: "GET_PAIR_STATUS",
                    pairs: pairs_for_ajax,
                    open_time: time + timeDiff,
                    close_time: closeTime + timeDiff,
                    close_price: oldClosePrice
                }),
                success: function (response) {
                    try {
                        if (response.startsWith('blocked')) {
                            var fixed_price = parseFloat(response.split(":")[1]);
                            if (parseFloat(fixed_price) > 1) {
                                fixed_price = fixed_price.toFixed(2);
                            } else {
                                fixed_price = fixed_price.toFixed(6);
                            }

                            $("#c_i_p_ajax_sp2").html(fixed_price);
                            $("#aj_live_price_3").html(fixed_price);
                            var new_symbol = symbol;
                            $('html head').find('title').text("$" + addCommas(fixed_price) + " - " + symbol);
                            var up = pair_price <= fixed_price;
                            pair_price = fixed_price
                            updateBuyAvailable(false);
                            updateSellAvailable(false);

                            $("#aj_live_new_price_block_2").html("$" + fixed_price);
                            $("#aj_live_new_price_block_1").html(fixed_price);
                            $("#aj_live_new_price_block_1").css('color', up ? '#03a66d' : '#F6465D');
                            $("#price-svg").attr('src', up ? '../assets/img/trading/arrow-up.svg' : '../assets/img/trading/arrow-down.svg');

                            $("#currency_in_list_" + new_symbol).html(fixed_price);

                            if (last_currency_price < pair_price || last_currency_price === 0) {
                                $("#price_block_minus_plus").removeClass("order__info-price-minus");
                                $("#price_block_minus_plus").removeClass("order__info-price-plus");

                                $("#price_block_minus_plus").addClass("order__info-price-plus");
                            } else {
                                $("#price_block_minus_plus").removeClass("order__info-price-minus");
                                $("#price_block_minus_plus").removeClass("order__info-price-plus");

                                $("#price_block_minus_plus").addClass("order__info-price-minus");
                            }

                            last_currency_price = pair_price;
                        } else if (response == 'false') {
                            //todo: closeTime?

                            high = get_stable_percent(parseFloat(resp_socket.k.h));
                            low = get_stable_percent(parseFloat(resp_socket.k.l));
                            //todo: VERY IMPORTANT! For pumps swap k.c -> k.o
                            //k.o / k.c
                            close = get_stable_percent(parseFloat(resp_socket.k.c));
                            open = get_stable_percent(parseFloat(resp_socket.k.o));

                            rez = {
                                time: closeTime,
                                open: open,
                                high: high,
                                low: low,
                                close: close
                            };

                            candleSeries.update(rez)

                            var fixed_price = parseFloat(close);
                            if (parseFloat(close) > 1) {
                                fixed_price = fixed_price.toFixed(2);
                            } else {
                                fixed_price = fixed_price.toFixed(6);
                            }

                            $("#c_i_p_ajax_sp2").html(fixed_price);
                            $("#aj_live_price_3").html(fixed_price);
                            var new_symbol = symbol;
                            $('html head').find('title').text("$" + addCommas(fixed_price) + " - " + symbol);
                            var up = pair_price <= parseFloat(close);
                            pair_price = parseFloat(close);
                            updateBuyAvailable(false);
                            updateSellAvailable(false);

                            $("#aj_live_new_price_block_2").html("$" + pair_price);
                            $("#aj_live_new_price_block_1").html(pair_price);
                            $("#aj_live_new_price_block_1").css('color', up ? '#03a66d' : '#F6465D');
                            $("#price-svg").attr('src', up ? '../assets/img/trading/arrow-up.svg' : '../assets/img/trading/arrow-down.svg');

                            $("#currency_in_list_" + new_symbol).html(pair_price);

                            if (last_currency_price < pair_price || last_currency_price === 0) {
                                $("#price_block_minus_plus").removeClass("order__info-price-minus");
                                $("#price_block_minus_plus").removeClass("order__info-price-plus");

                                $("#price_block_minus_plus").addClass("order__info-price-plus");
                            } else {
                                $("#price_block_minus_plus").removeClass("order__info-price-minus");
                                $("#price_block_minus_plus").removeClass("order__info-price-plus");

                                $("#price_block_minus_plus").addClass("order__info-price-minus");
                            }

                            last_currency_price = pair_price;
                        } else {
                            open = oldClosePrice;
                            low = open;
                            close = parseFloat(response);
                            high = close;

                            rez = {
                                time: closeTime,
                                open: open,
                                high: high,
                                low: low,
                                close: close
                            };

                            candleSeries.update(rez);

                            var fixed_price = close;
                            if (close > 1) {
                                fixed_price = fixed_price.toFixed(2);
                            } else {
                                fixed_price = fixed_price.toFixed(6);
                            }

                            $("#c_i_p_ajax_sp2").html(fixed_price);
                            $("#aj_live_price_3").html(fixed_price);
                            var new_symbol = symbol;
                            $('html head').find('title').text("$" + addCommas(fixed_price) + " - " + symbol);

                            pair_price = close;
                            updateBuyAvailable(false);
                            updateSellAvailable(false);

                            last_currency_price = pair_price;
                        }
                        oldClosePrice = close;
                    } catch (error) {
                        console.log(error);
                    }
                }
            });
        }

        leftpairList = document.querySelectorAll('.link'); //document.querySelectorAll('.link')[27].childNodes[3].innerText = 11

        btc_pairs_label = document.querySelectorAll('#btc_pairs_label');
        eth_pairs_label = document.querySelectorAll('#eth_pairs_label');
        usd_pairs_label = document.querySelectorAll('#usd_pairs_label');

        btcPairs = document.querySelectorAll('.BTC');
        ethPairs = document.querySelectorAll('.ETH');
        usdPairs = document.querySelectorAll('.USD');

        btc_pairs_label.forEach(element => {
            element.onclick = function () {
                for (i = 0; i < ethPairs.length; i++) {
                    ethPairs[i].style.display = 'none';
                }
                for (i = 0; i < usdPairs.length; i++) {
                    usdPairs[i].style.display = 'none';
                }
                for (i = 0; i < btcPairs.length; i++) {
                    btcPairs[i].style.display = 'table-row';
                }
                document.querySelector('#underline_bar').style.left = "90px";
            }
        });

        eth_pairs_label.forEach(element => {
            element.onclick = function () {
                for (i = 0; i < btcPairs.length; i++) {
                    btcPairs[i].style.display = 'none';
                }
                for (i = 0; i < usdPairs.length; i++) {
                    usdPairs[i].style.display = 'none';
                }
                for (i = 0; i < ethPairs.length; i++) {
                    ethPairs[i].style.display = 'table-row';
                }
                document.querySelector('#underline_bar').style.left = "158px";
            }
        });

        usd_pairs_label.forEach(element => {
            element.onclick = function () {
                for (i = 0; i < ethPairs.length; i++) {
                    ethPairs[i].style.display = 'none';
                }
                for (i = 0; i < btcPairs.length; i++) {
                    btcPairs[i].style.display = 'none';
                }
                for (i = 0; i < usdPairs.length; i++) {
                    usdPairs[i].style.display = 'table-row';
                }
                document.querySelector('#underline_bar').style.left = "12px";
            }
        });

        for (i = 0; i < btcPairs.length; i++) {
            btcPairs[i].style.display = 'none';
        }

        for (i = 0; i < ethPairs.length; i++) {
            ethPairs[i].style.display = 'none';
        }

        link = document.querySelectorAll('.link');
        link.forEach(element => {
            element.onclick = function () {
                document.location.href = '../profile/stock-trading?currency=' + element.id;
            }
        });
        } // End of domain !== "stocks" block (WebSocket and crypto pair selectors)

// Auto calculate prices from buy and sell inputs

        var sign_in = $("#sign_in").val();

        var user_balance = $("#" + pair_two + "_balance").val();
        var user_available = 0;

        // Update stock price periodically for stocks
        if (domain === "stocks") {
            setInterval(function () {
                let stockSymbol = pairs_value.split("_")[0].toUpperCase();
                $.ajax({
                    url: "../api/user/stock-trading",
                    type: "POST",
                    contentType: 'application/json; charset=UTF-8',
                    data: JSON.stringify({
                        action: "GET_PRICE",
                        stock: stockSymbol
                    }),
                    success: function (response) {
                        let price = parseFloat(response);
                        if (!isNaN(price) && price > 0) {
                            let fixed_price = price > 1 ? price.toFixed(2) : price.toFixed(6);
                            var up = pair_price <= price;
                            pair_price = price;
                            
                            $("#c_i_p_ajax_sp2").html(fixed_price);
                            $("#aj_live_price_3").html(fixed_price);
                            var new_symbol = symbol;
                            $('html head').find('title').text("$" + addCommas(fixed_price) + " - " + symbol);
                            
                            $("#aj_live_new_price_block_2").html("$" + fixed_price);
                            $("#aj_live_new_price_block_1").html(fixed_price);
                            $("#aj_live_new_price_block_1").css('color', up ? '#03a66d' : '#F6465D');
                            $("#price-svg").attr('src', up ? '../assets/img/trading/arrow-up.svg' : '../assets/img/trading/arrow-down.svg');
                            $("#currency_in_list_" + new_symbol).html(fixed_price);
                            
                            if (last_currency_price < pair_price || last_currency_price === 0) {
                                $("#price_block_minus_plus").removeClass("order__info-price-minus");
                                $("#price_block_minus_plus").addClass("order__info-price-plus");
                            } else {
                                $("#price_block_minus_plus").removeClass("order__info-price-plus");
                                $("#price_block_minus_plus").addClass("order__info-price-minus");
                            }
                            
                            last_currency_price = pair_price;
                            updateBuyAvailable(false);
                            updateSellAvailable(false);
                        }
                    }
                });
            }, 5000); // Update every 5 seconds
        }

        /*$(document).ready(function () {
            setInterval(function () {
                user_balance = $("#" + pair_two + "_balance").val();

                user_available = fixNumber(user_balance);

                $("#buy_available").html(user_available);
                $("#buy_available2").html(user_available);
                $("#buy_available3").html(user_available);

            }, 1500);
        });*/
//buy
        $('#buy_amount_input').keyup(function (e) {
            buyBy = "input"
            updateBuyAvailable(false);
        });

//sell
        $('#sell_amount_input').keyup(function (e) {
            sellBy = "input";
            updateSellAvailable(false);
        });

        // ---------------- Sell and Buy buttons -----------------------//
        $("#btn_buy").on("click", function () {
            var range_val_buy = $(".order__slider-buy-market").val();
            var available_usd = $("#buy_available2").html();
            available_usd = parseFloat(available_usd);

            if (available_usd == 0) {
                noti(getMessage('trading.no.balance'), "error");
            } else {
                var buyAmount = $("#buy_amount_input").val();
                var result_change = buyAmount !== '' && parseFloat(buyAmount) > 0 ? parseFloat(buyAmount) : available_usd / 100 * range_val_buy;
                result_change = fixNumber(result_change, 2);

                var result_price = result_change / get_percent(pair_price);
                result_price = fixNumber(result_price, 6);

                $("#buy_amount_input").val(result_change);
                $("#buy_stock_available").html(result_price);
            }

            var buy_amount = $("#buy_amount_input").val();
            var buy_amount_crypto = $("#buy_stock_available").html();
            var buy_available = $("#buy_available").html();
            buy_available = fixNumber(buy_available, 8)

            if (buy_amount == "" || parseFloat(buy_amount) <= 0) {
                noti(getMessage("trading.enter.buy.amount"), "error");
            } else {
                noti(getMessage("trading.processing"), "info");
                $.ajax({
                    url: "../api/user/stock-trading",
                    type: "POST",
                    contentType: "application/json",
                    data: JSON.stringify({
                        action: "CREATE_ORDER",
                        type: "BUY",
                        price: pair_price,
                        stock: symbol,
                        amount: parseFloat(buy_amount)
                    }),
                    success: function (response) {
                        switch (response) {
                            case "success": {
                                loadOrdersTable("GET_OPEN_ORDERS", "#orders_table");
                                noti(getMessage("trading.created.order.buy"), "success");
                                $("#buy_amount_input").val("");
                                $("#buy_stock_available").html("0");
                                updateTradingBalance();
                                break;
                            }
                            case "trading_ban": {
                                errorPopup('TRADING');
                                break;
                            }
                            case "trading_disabled": {
                                noti("Trading is temporarily disabled for this asset", "error");
                                break;
                            }
                            case "stock_not_found": {
                                noti("This asset is not available for trading", "error");
                                break;
                            }
                            case "amount_error": {
                                noti(getMessage("trading.amount.not.corrected"), "error");
                                break;
                            }
                            case "no_balance": {
                                noti("Not enough balance", "error");
                                break;
                            }
                            case "already_exists": {
                                noti(getMessage("trading.order.already.exists"), "error");
                                break;
                            }
                            case "min_amount": {
                                noti(getMessage("trading.min.amount"), "error");
                                break;
                            }
                            default: {
                                noti(getMessage("user.api.error.null"), "error");
                                break;
                            }
                        }
                    }
                });
            }
        });

        $("#btn_sell").on("click", function () {
            var range_val_sell = $(".order__slider-sell-market").val();
            var available_usd = $("#sell_available2").html();
            available_usd = parseFloat(available_usd);

            if (available_usd == 0) {
                noti("You don't have enough balance", "info");
            } else {
                const sellAmount = $("#sell_amount_input").val();
                var result_change = sellAmount !== '' && parseFloat(sellAmount) > 0 ? parseFloat(sellAmount) : available_usd / 100 * range_val_sell;

                var result_price = result_change * get_percent(pair_price);
                result_price = fixNumber(result_price, 6);

                $("#sell_amount_input").val(fixNumber(result_change, 6));
                $("#sell_stock_available").html(result_price);
            }

            var sell_amount = $("#sell_amount_input").val();
            var sell_available = $("#sell_available").html();
            var sell_fee = $("#sell_fee").html();
            sell_available_fee = sell_available - sell_fee;

            if (pair_price == 0) {
                alert('error pair price');
            } else {
                if (sell_amount == "" || parseFloat(sell_amount) <= 0) {
                    noti(getMessage("trading.enter.sell.amount"), "info");
                } else if (parseFloat(sell_amount) > parseFloat(sell_available)) {
                    noti(getMessage("trading.no.balance.available"), [sell_available, pair_one.toUpperCase()], "error");
                } else {
                    noti(getMessage("trading.processing"), "info");

                    $.ajax({
                        url: "../api/user/stock-trading",
                        type: "POST",
                        contentType: "application/json",
                        data: JSON.stringify({
                            action: "CREATE_ORDER",
                            type: "SELL",
                            price: pair_price,
                            stock: symbol,
                            amount: parseFloat(sell_amount)
                        }),
                        success: function (response) {
                            switch (response) {
                                case "success": {
                                    loadOrdersTable("GET_OPEN_ORDERS", "#orders_table");
                                    noti(getMessage("trading.created.order.sell"), "success");
                                    updateTradingBalance();
                                    break;
                                }
                                case "trading_ban": {
                                    errorPopup('TRADING');
                                    break;
                                }
                                case "trading_disabled": {
                                    noti("Trading is temporarily disabled for this asset", "error");
                                    break;
                                }
                                case "stock_not_found": {
                                    noti("This asset is not available for trading", "error");
                                    break;
                                }
                                case "amount_error": {
                                    noti(getMessage("trading.amount.not.corrected"), "error");
                                    break;
                                }
                                case "no_balance": {
                                    noti("Not enough balance", "error");
                                    break;
                                }
                                case "already_exists": {
                                    noti(getMessage("trading.order.already.exists"), "error");
                                    break;
                                }
                                case "min_amount": {
                                    noti(getMessage("trading.min.amount"), "error");
                                    break;
                                }
                                default: {
                                    noti(getMessage("user.api.error.null"), "error");
                                    break;
                                }
                            }
                        }
                    });
                }
            }
        });

        setInterval(function () {
            $.ajax({
                url: "../api/user/stock-trading",
                type: "POST",
                contentType: "application/json",
                data: JSON.stringify({
                    action: "CLOSE_OPEN_ORDERS"
                }),
                success: function (response) {
                    if (response === 'true') {
                        noti(getMessage("trading.currency.purchased"), "success");
                    }

                    loadOrdersTable("GET_OPEN_ORDERS", "#orders_table");
                    loadOrdersTable("GET_HISTORY_ORDERS", "#orders_history");

                    updateTradingBalance()
                }
            });
        }, 10000);
        ///////////////////////////////-END-///////////////////////////////

        function randomNumber() {
            var random_number_2 = Math.floor((Math.random() * 7) + 1);
            var random_true = '';
            if (random_number_2 == 1) {
                random_true = '5';
            } else if (random_number_2 == 2) {
                random_true = '8';
            } else if (random_number_2 == 3) {
                random_true = '10';
            } else if (random_number_2 == 4) {
                random_true = '20';
            } else if (random_number_2 == 5) {
                random_true = '40';
            } else if (random_number_2 == 6) {
                random_true = '60';
            } else if (random_number_2 == 7) {
                random_true = '80';
            } else {
                random_true = '';
            }

            return random_true;
        }

        function formatPrice(price) {
            if (price > 100) {
                return parseFloat(price).toFixed(2);
            }
            if (price > 1 && price < 100) {
                return parseFloat(price).toFixed(4);
            }
            if (price <= 1 && price > 0.001) {
                return parseFloat(price).toFixed(5);
            }
            if (price < 0.001) {
                return parseFloat(price).toFixed(8);
            }
        }

        //start orderBook
        var asksI = 0;
        var bidsI = 0;
        var asks;
        var bids;
        var limit = 1000;

        async function updateOrderBook() {
            // Stocks don't use Binance API - skip order book for stocks
            if (domain === "stocks") {
                return;
            }
            await fetch("https://api." + domain + "/api/v3/depth?symbol=" + pairs_value + "&limit=" + limit).then(response => {
                response.json().then(json => {
                    asks = json['asks'];
                    bids = json['bids'];
                    bids = reverseArray(bids);

                    if (limit === 1000) {
                        for (asksI = 0; asksI < 30; asksI++) {
                            addOrderItem(true, asks[asksI]);
                            addOrderItem(false, bids[asksI]);
                        }

                        bidsI = asksI;

                        limit = 300;
                    }
                });
            });
        }

        function reverseArray(arr) {
            const result = [];
            for (let i = arr.length - 1; i >= 0; i--) {
                result.push(arr[i]);
            }
            return result;
        }

        // Only run crypto order book code for non-stock domains
        if (domain !== "stocks") {
            (async function() {
                await updateOrderBook();

                setInterval(async () => {
            if (Math.random() <= 0.5) {
                if (asks && asks.length > 0) {
                    if (asksI >= asks.length) {
                        asksI = 0;
                        bidsI = 0;
                        await updateOrderBook();
                    } else {
                        const val = asks[asksI];
                        addOrderItem(true, val, true);
                        asksI++;
                    }
                }
            } else {
                if (bids && bids.length > 0) {
                    if (bidsI >= bids.length) {
                        asksI = 0;
                        bidsI = 0;
                        await updateOrderBook();
                    } else {
                        const val = bids[bidsI];
                        addOrderItem(false, val, true);
                        bidsI++;
                    }
                }
            }
        }, 1000);
            })(); // End of async IIFE for crypto order book
        } // End of domain !== "stocks" check

        function addOrderItem(isAsk, val, del) {
            const price = val[0];
            const amount = val[1];
            const amountUsdt = get_percent(parseFloat(price) * parseFloat(amount));

            const html = `
                        <div class="book__item ` + (isAsk ? "green_tr" : "red_tr") + `">
                            <div class="book__item-fill" style="width: ` + randomNumber() + `%;"></div>
                            <div class="book__item-price">
                                ` + formatPrice(get_percent(parseFloat(price))) + `
                            </div>
                            <div class="book__item-size">
                                ` + amount + `
                            </div>
                            <div class="book__item-sum">
                                ` + addCommas(amountUsdt.toFixed(2)) + `
                            </div>
                        </div>`;

            $("#order_" + (isAsk ? "sell" : "buy") + "_div").prepend(html);

            if (del) {
                $("#order_" + (isAsk ? "sell" : "buyf") + "_div").children().last().remove();
            }
        }

        //recent orders
        // Stocks don't use Binance API - skip recent orders for stocks
        if (domain !== "stocks") {
        fetch("https://api." + domain + "/api/v3/depth?symbol=" + pairs_value + "&limit=300").then(response => {
            response.json().then(json => {
                function shuffleArray(array) {
                    for (let i = array.length - 1; i > 0; i--) {
                        const j = Math.floor(Math.random() * (i + 1));
                        [array[i], array[j]] = [array[j], array[i]];
                    }
                }

                let orderArray = [];
                let bids = json.bids;
                let asks = json.asks;
                shuffleArray(bids);
                shuffleArray(asks);
                for (let i = 0; i < Math.min(50, bids.length); i++) {
                    orderArray.push([
                        get_percent(parseFloat(bids[i][0])),
                        bids[i][1],
                        "false"
                    ]);
                }
                for (let i = 0; i < Math.min(50, asks.length); i++) {
                    orderArray.push([
                        get_percent(parseFloat(asks[i][0])),
                        asks[i][1],
                        "true"
                    ]);
                }
                orderArray.sort(() => Math.random() - 0.5);
                let orderBook = new Map();
                for (let i = 1; i <= 100; i++) {
                    orderBook.set(String(i), orderArray[i - 1]);
                }
                var json_price = JSON.parse(JSON.stringify(Object.fromEntries(orderBook), null, 2));
                var json_count = 1;
                var recent_tr_block_id = 21; //start 6
                var recent_new_tr_block_id = 47; // start 7

                var recent_all_block = '';

                for (var iii = 0; iii < 20; iii++) {
                    var json_live_price = parseFloat(json_price[json_count][0]);
                    var json_live_amount = parseFloat(json_price[json_count][1]);
                    var json_live_amount_fix = json_live_amount.toFixed(4);
                    if (json_live_amount > 1) {
                        json_live_amount_fix = json_live_amount.toFixed(2);
                    } else {
                        json_live_amount_fix = json_live_amount.toFixed(6);
                    }

                    var json_live_m = json_price[json_count][2];
                    json_count = json_count + 1;

                    if (json_count > 99) {
                        json_count = 1;
                    }

                    //now time
                    //now time
                    var dt = new Date();
                    var now = dt;
                    var this_month = dt.getMonth() + 1;

                    const time = `${now.getDate().toString().padStart(2, '0')}/${(now.getMonth() + 1).toString().padStart(2, '0')} ${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`;

                    var recent_number = Math.floor((Math.random() * 2) + 1);

                    if (json_live_m == 'true') {
                        recent_status = 'buy';
                    } else {
                        recent_status = 'sell';
                    }

                    function random_number() {
                        // Random Number Red
                        var random_number_2 = Math.floor((Math.random() * 7) + 1);
                        var random_true = '';
                        if (random_number_2 == 1) {
                            random_true = '5';
                        } else if (random_number_2 == 2) {
                            random_true = '8';
                        } else if (random_number_2 == 3) {
                            random_true = '10';
                        } else if (random_number_2 == 4) {
                            random_true = '20';
                        } else if (random_number_2 == 5) {
                            random_true = '40';
                        } else if (random_number_2 == 6) {
                            random_true = '60';
                        } else if (random_number_2 == 7) {
                            random_true = '80';
                        } else {
                            random_true = '';
                        }

                        return random_true;
                    }

                    // recent trade
                    var live_json_form = json_live_price;
                    if (live_json_form > 10) {
                        live_json_form = live_json_form.toFixed(2);
                    } else if (live_json_form > 0.1) {
                        live_json_form = live_json_form.toFixed(4);
                    } else {
                        live_json_form = live_json_form.toFixed(6);
                    }

                    recent_all_block = recent_all_block + `<div class="trades__item ` + recent_status + `" id="recent_tr_` + recent_new_tr_block_id + `">
                                                    <div class="trades__item-price">
                                                        ` + addCommas(live_json_form) + `
                                                    </div>
                                                    <div class="trades__item-size">
                                                        ` + json_live_amount_fix + `
                                                    </div>
                                                    <div class="trades__item-time">
                                                        ` + time + `
                                                    </div>
                                                </div>`;

                    var remove_recent_id = recent_new_tr_block_id - recent_tr_block_id;
                    $("#recent_tr_" + remove_recent_id).remove();
                    recent_new_tr_block_id = recent_new_tr_block_id + 1;

                    if (iii == 19) {
                        $("#recent_orders").prepend(recent_all_block);
                    }
                }

                function doSomething() {
                    var json_live_price = parseFloat(json_price[json_count][0]);
                    var json_live_amount = parseFloat(json_price[json_count][1]);
                    var json_live_amount_fix = json_live_amount.toFixed(4);
                    if (json_live_amount > 1) {
                        json_live_amount_fix = json_live_amount.toFixed(2);
                    } else {
                        json_live_amount_fix = json_live_amount.toFixed(6);
                    }
                    var json_live_m = json_price[json_count][2];
                    json_count = json_count + 1;

                    if (json_count > 99) {
                        json_count = 1;
                    }

                    //now time
                    var dt = new Date();
                    var now = dt;
                    var this_month = dt.getMonth() + 1;

                    const time = `${now.getDate().toString().padStart(2, '0')}/${(now.getMonth() + 1).toString().padStart(2, '0')} ${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`;

                    var recent_number = Math.floor((Math.random() * 2) + 1);

                    if (json_live_m == 'true') {
                        recent_status = 'buy';
                    } else {
                        recent_status = 'sell';
                    }

                    function random_number() {
                        // Random Number Red
                        var random_number_2 = Math.floor((Math.random() * 7) + 1);
                        var random_true = '';
                        if (random_number_2 == 1) {
                            random_true = '5';
                        } else if (random_number_2 == 2) {
                            random_true = '8';
                        } else if (random_number_2 == 3) {
                            random_true = '10';
                        } else if (random_number_2 == 4) {
                            random_true = '20';
                        } else if (random_number_2 == 5) {
                            random_true = '40';
                        } else if (random_number_2 == 6) {
                            random_true = '60';
                        } else if (random_number_2 == 7) {
                            random_true = '80';
                        } else {
                            random_true = '';
                        }

                        return random_true;
                    }

                    var new_live_json_form = json_live_price;
                    if (new_live_json_form > 10) {
                        new_live_json_form = new_live_json_form.toFixed(2);
                    } else if (new_live_json_form > 0.1) {
                        new_live_json_form = new_live_json_form.toFixed(4);
                    } else {
                        new_live_json_form = new_live_json_form.toFixed(6);
                    }

                    // recent trade
                    $("#recent_orders").prepend(`<div class="trades__item ` + recent_status + `" id="recent_tr_` + recent_new_tr_block_id + `">
                                        <div class="trades__item-price">
                                            ` + addCommas(new_live_json_form) + `
                                        </div>
                                        <div class="trades__item-size">
                                            ` + json_live_amount_fix + `
                                        </div>
                                        <div class="trades__item-time">
                                            ` + time + `
                                        </div>
                                    </div>`);

                    var remove_recent_id = recent_new_tr_block_id - recent_tr_block_id;
                    $("#recent_tr_" + remove_recent_id).remove();
                    recent_new_tr_block_id = recent_new_tr_block_id + 1;
                }

                var i1;
                var rand = 300;

                function randomize() {
                    doSomething();
                    rand = Math.round(Math.random() * (3000 - 500)) + 500;
                    clearInterval(i1);
                    i1 = setInterval(randomize, rand);
                }

                i1 = setInterval(randomize, rand);
            });
        });
        } // End of domain !== "stocks" check for recent orders

        if (sign_in == 'true') {
            setInterval(function () {
                updateTradingBalance();
            }, 3000);
        }

        var buyBy = "none";
        var sellBy = "none";

        $(".order__slider-buy-market").on("change", function (e) {
            buyBy = "slider";
            updateBuyAvailable(true);
        });

        $(".order__slider-sell-market").on("change", function (e) {
            sellBy = "slider";
            updateSellAvailable(true);
        });

        function updateBuyAvailable(withNoti) {
            if (buyBy === "none") {
                return;
            }
            if (buyBy === "input") {
                var buy_amount = $("#buy_amount_input").val();

                if (buy_amount == "") {
                    $("#buy_stock_available").html("0");
                } else {
                    var result_price = parseFloat(buy_amount);
                    result_price = fixNumber(result_price, 8);

                    var total_usd = result_price / pair_price;

                    $("#buy_stock_available").html(fixNumber(total_usd, 6));
                }
                return;
            }
            var range_val_buy = $(".order__slider-buy-market").val();
            var available_usd = $("#buy_available2").html();
            available_usd = parseFloat(available_usd);

            if (withNoti && available_usd == 0) {
                noti(getMessage("trading.no.balance"), "error");
            } else {
                var result_change = available_usd / 100 * range_val_buy;
                result_change = fixNumber(result_change, 2);

                var result_price = result_change / pair_price;
                result_price = fixNumber(result_price, 6);

                $("#buy_amount_input").val(result_change);
                $("#buy_stock_available").html(result_price);
            }
        }

        function updateSellAvailable(withNoti) {
            if (sellBy === "none") {
                return;
            }
            if (sellBy === "input") {
                var sell_amount = $("#sell_amount_input").val();
                var result_price = sell_amount * pair_price;
                result_price = fixNumber(result_price, 2);

                $("#sell_stock_available").html(result_price);
                return;
            }
            var range_val_sell = $(".order__slider-sell-market").val();
            var available_usd = $("#sell_available2").html();
            available_usd = parseFloat(available_usd);

            if (withNoti && available_usd == 0) {
                noti(getMessage("trading.no.balance"), "error");
            } else {
                var result_change = available_usd / 100 * range_val_sell;

                var result_price = result_change * pair_price;
                result_price = fixNumber(result_price, 6);

                $("#sell_amount_input").val(fixNumber(result_change, 6));
                $("#sell_stock_available").html(result_price);
            }
        }

    //start limit orders

    // ---------------- Sell and Buy buttons -----------------------//
    $("#btn_limit_buy").on("click", function () {
        var price = $("#limit_buy_price").val();
        var amount = $("#limit_buy_amount").val();
        if (price === '' || amount === '' || parseFloat(price) <= 0 || parseFloat(amount) <= 0) {
            noti(getMessage("trading.price.not.corrected"), 'warning');
            return;
        }

        noti("Processing..", "info");
        $.ajax({
            url: "../api/user/stock-trading",
            type: "POST",
            contentType: "application/json",
            data: JSON.stringify({
                action: "CREATE_LIMIT_ORDER",
                type: "BUY",
                price: parseFloat(price),
                amount: parseFloat(amount),
                stock: symbol
            }),
            success: function (response) {
                switch (response) {
                    case "success": {
                        loadOrdersTable("GET_OPEN_ORDERS", "#orders_table");
                        noti(getMessage("trading.limit.order.created"), "success");
                        $("#limit_buy_amount").val('');
                        $("#limit_buy_total").val('');
                        updateTradingBalance();
                        break;
                    }
                    case "trading_ban": {
                        errorPopup('TRADING');
                        break;
                    }
                    case "trading_disabled": {
                        noti("Trading is temporarily disabled for this asset", "error");
                        break;
                    }
                    case "stock_not_found": {
                        noti("This asset is not available for trading", "error");
                        break;
                    }
                    case "amount_error": {
                        noti(getMessage("trading.amount.not.corrected"), "error");
                        break;
                    }
                    case "no_balance": {
                        noti("Not enough balance", "error");
                        break;
                    }
                    case "already_exists": {
                        noti(getMessage("trading.limit.order.already.exists"), "error");
                        break;
                    }
                    case "min_amount": {
                        noti(getMessage("trading.min.amount"), "error");
                        break;
                    }
                    default: {
                        noti(getMessage("user.api.error.null"), "error");
                        break;
                    }
                }
            }
        });
    });

    $("#btn_limit_sell").on("click", function () {
        var price = $("#limit_sell_price").val();
        var amount = $("#limit_sell_amount").val();
        if (price === '' || amount === '' || parseFloat(price) <= 0 || parseFloat(amount) <= 0) {
            noti('Price or amount not corrected', 'warning');
            return;
        }

        noti("Processing..", "info");
        $.ajax({
            url: "../api/user/stock-trading",
            type: "POST",
            contentType: "application/json",
            data: JSON.stringify({
                action: "CREATE_LIMIT_ORDER",
                type: "SELL",
                price: parseFloat(price),
                amount: parseFloat(amount),
                stock: symbol
            }),
            success: function (response) {
                switch (response) {
                    case "success": {
                        loadOrdersTable("GET_OPEN_ORDERS", "#orders_table");
                        noti("Limit order successfully created to sell currency", "success");
                        $("#limit_sell_amount").val('');
                        $("#limit_sell_total").val('');
                        updateTradingBalance();
                        break;
                    }
                    case "trading_ban": {
                        errorPopup('TRADING');
                        break;
                    }
                    case "trading_disabled": {
                        noti("Trading is temporarily disabled for this asset", "error");
                        break;
                    }
                    case "stock_not_found": {
                        noti("This asset is not available for trading", "error");
                        break;
                    }
                    case "amount_error": {
                        noti(getMessage("trading.amount.not.corrected"), "error");
                        break;
                    }
                    case "no_balance": {
                        noti("Not enough balance", "error");
                        break;
                    }
                    case "already_exists": {
                        noti(getMessage("trading.limit.order.already.exists"), "error");
                        break;
                    }
                    case "min_amount": {
                        noti(getMessage("trading.min.amount"), "error");
                        break;
                    }
                    default: {
                        noti(getMessage("user.api.error.null"), "error");
                        break;
                    }
                }
            }
        });
    });


    let limitBuyBy = 'none';
    let limitSellBy = 'none';

    $("#limit_buy_price").on('input', () => {
        limitBuyBy = "input";
        updateLimitBuyAvailable(true);
    });

    $("#limit_buy_amount").on('input', () => {
        var price = $("#limit_buy_price").val();
        if (price === '' || price <= 0) {
            noti(getMessage("trading.must.specify.price"), 'error');
            return;
        }
        limitBuyBy = "input";
        updateLimitBuyAvailable(true);
    });

    $("#limit_sell_price").on('input', () => {
        limitSellBy = "input";
        updateLimitSellAvailable(true);
    });

    $("#limit_sell_amount").on('input', () => {
        var price = $("#limit_sell_price").val();
        if (price === '' || price <= 0) {
            noti(getMessage("trading.must.specify.price"), 'error');
            return;
        }
        limitSellBy = "input";
        updateLimitSellAvailable(true);
    });

    $(".order__slider-buy-limit").on("change", function (e) {
        var price = $("#limit_buy_price").val();
        if (price === '' || price <= 0) {
            noti(getMessage("trading.must.specify.price"), 'error');
            return;
        }
        limitBuyBy = "slider";
        updateLimitBuyAvailable(true);
    });

    $(".order__slider-sell-limit").on("change", function (e) {
        var price = $("#limit_sell_price").val();
        if (price === '' || price <= 0) {
            noti(getMessage("trading.must.specify.price"), 'error');
            return;
        }
        limitSellBy = "slider";
        updateLimitSellAvailable(true);
    });

    function updateLimitBuyAvailable(withNoti) {
        if (limitBuyBy === "none") {
            return;
        }
        var price = $("#limit_buy_price").val();
        if (limitBuyBy === "input") {
            var size = $("#limit_buy_amount").val();

            var total = fixNumber(price * size, 6);

            $("#limit_buy_total").val(total);
            return;
        }

        var range_val_buy = $(".order__slider-buy-limit").val();
        var available_usd = $("#buy_available2").html();
        available_usd = parseFloat(available_usd);

        if (withNoti && available_usd == 0) {
            noti(getMessage("trading.no.balance"), "error");
        } else {
            var result_change = available_usd / 100 * range_val_buy;
            result_change = fixNumber(result_change, 2);

            var result_price = result_change / price;
            result_price = fixNumber(result_price, 6);

            $("#limit_buy_amount").val(result_price);
            $("#limit_buy_total").val(result_change);
        }
    }

    function updateLimitSellAvailable(withNoti) {
        if (limitSellBy === "none") {
            return;
        }
        var price = $("#limit_sell_price").val();
        if (limitSellBy === "input") {
            var size = $("#limit_sell_amount").val();

            var total = fixNumber(price * size, 6);

            $("#limit_sell_total").val(total);
            return;
        }

        var range_val_sell = $(".order__slider-sell-limit").val();
        var available_usd = $("#sell_available2").html();
        available_usd = parseFloat(available_usd);

        if (withNoti && available_usd == 0) {
            noti(getMessage("trading.no.balance"), "error");
        } else {
            var result_change = available_usd / 100 * range_val_sell;

            var result_price = result_change * price;
            result_price = fixNumber(result_price, 8);

            $("#limit_sell_amount").val(result_change);
            $("#limit_sell_total").val(result_price);
        }
    }
    //end limit orders
    } // end setupPriceUpdates()
    
    // Initialize stock trading features (order book, real-time updates, market status)
    if (domain === "stocks") {
        console.log("🚀 Initializing stock trading features...");
        
        // Initialize market status (updates every minute)
        updateMarketStatusUI();
        setInterval(updateMarketStatusUI, 60000);
        console.log("✅ Market status indicator initialized");
        
        // Start order book updates (every 3 seconds when market open, 10 seconds when closed)
        function scheduleOrderBookUpdate() {
            const status = getMarketStatus();
            const interval = status.status === 'open' ? 3000 : 10000;
            updateOrderBook();
            setTimeout(scheduleOrderBookUpdate, interval);
        }
        setTimeout(scheduleOrderBookUpdate, 1000); // Wait for price data first
        console.log("✅ Order book updates started (market-aware)");
        
        // Start price updates (every 5 seconds)
        setInterval(updateRealTimePrice, 5000);
        updateRealTimePrice(); // Initial call
        console.log("✅ Real-time price updates started");
        
        // Initialize stock recent trades (market-hours aware)
        setTimeout(initStockRecentTrades, 1500); // Wait for price to load
        console.log("✅ Recent trades generator started (market-aware)");
        
        console.log("✅ Stock trading page fully initialized!");
    }
}
