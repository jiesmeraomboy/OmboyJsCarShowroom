// @ts-nocheck
// Mini Backbone Shop - app.js (cleaned, ready to save as js.js)
// Note: This file expects Backbone/Underscore/jQuery to be loaded in the page.

(function () {
  'use strict';

  // --- Models & Collections ---
  var Product = Backbone.Model.extend({
    defaults: function () {
      return { name: '', price: 0, stock: 0, description: '', image: '', id: _.uniqueId('p') };
    }
  });

  var Products = Backbone.Collection.extend({
    model: Product,
    localStorageKey: 'mini-shop-products',
    initialize: function () {
      this.load();
      this.on('add remove change', this.save, this);
    },
    save: function () {
      localStorage.setItem(this.localStorageKey, JSON.stringify(this.toJSON()));
    },
    load: function () {
      var raw = localStorage.getItem(this.localStorageKey);
      if (raw) {
        try { this.reset(JSON.parse(raw)); } catch (e) { console.error('load products failed', e); }
      }
    }
  });

  var Client = Backbone.Model.extend({
    defaults: function () { return { name: '', card: '', address: '', id: _.uniqueId('c') }; }
  });

  var Clients = Backbone.Collection.extend({
    model: Client,
    localStorageKey: 'mini-shop-clients',
    initialize: function () { this.load(); this.on('add remove change', this.save, this); },
    save: function () { localStorage.setItem(this.localStorageKey, JSON.stringify(this.toJSON())); },
    load: function () {
      var raw = localStorage.getItem(this.localStorageKey);
      if (raw) { try { this.reset(JSON.parse(raw)); } catch (e) { /* ignore */ } }
    }
  });

  // cart kept in memory (simple object map)
  var Cart = Backbone.Collection.extend({
    initialize: function () { this.items = {}; } // map productId -> qty
  });

  // --- App state ---
  var products = new Products();
  var clients = new Clients();
  var cart = new Cart();

  // --- Helper ---
  function formatCurrency(v) { return Number(v).toFixed(2); }

  // --- Views ---
  var ProductItemView = Backbone.View.extend({
    tagName: 'div',
    className: 'product-item',
    template: _.template(
  '<img src="<%- image || \"data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==\" %>" alt="img">' +
  '<div class="product-meta"><h4><%- name %></h4><p class="muted">₱ <%- price %> · stock: <%- stock %></p></div>' +
  '<div class="actions"><button class="edit small">Edit</button><button class="del small" style="background:#a00;color:#fff">Delete</button></div>'
),

    events: { 'click .edit': 'onEdit', 'click .del': 'onDelete' },
    initialize: function () { this.listenTo(this.model, 'change', this.render); },
    render: function () { this.$el.html(this.template(this.model.toJSON())); return this; },
    onEdit: function () { appView.loadProductToForm(this.model); },
    onDelete: function () { if (confirm('Delete product?')) { products.remove(this.model); appView.renderProducts(); } }
  });

  var AppView = Backbone.View.extend({
    el: 'body',
    initialize: function () {
      this.$productList = this.$('#productList');
      this.$storeGrid = this.$('#storeGrid');
      this.$cartItems = this.$('#cartItems');
      this.$cartCount = this.$('#cartCount');
      this.$cartTotal = this.$('#cartTotal');
      this.$clientList = this.$('#clientList');
      this.$lastPurchase = this.$('#lastPurchase');

      this.listenTo(products, 'reset add remove change', this.renderProducts);
      this.listenTo(clients, 'reset add remove change', this.renderClients);

      // form bindings
      $('#productForm').on('submit', _.bind(this.onSaveProduct, this));
      $('#cancelEdit').on('click', _.bind(this.resetProductForm, this));
      $('#newProductBtn').on('click', _.bind(this.resetProductForm, this));
      $('#search').on('input', _.bind(this.onSearch, this));

      $('#clientForm').on('submit', _.bind(this.onSaveClient, this));
      $('#cancelClient').on('click', _.bind(this.resetClientForm, this));

      $('#checkoutBtn').on('click', _.bind(this.onCheckout, this));

      this.renderProducts();
      this.renderStore();
      this.renderClients();
      this.renderCart();
    },

    // --- Products area ---
    renderProducts: function () {
      this.$productList.empty();
      products.each(function (p) {
        var v = new ProductItemView({ model: p });
        this.$productList.append(v.render().el);
      }, this);
      this.renderStore();
    },

    renderStore: function () {
      this.$storeGrid.empty();
      products.each(function (p) {
        var el = $('<div class="card"></div>');
        var img = $('<img>').attr('src', p.get('image') || 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="300" height="200"><rect width="100%" height="100%" fill="#0f0f0f"/><text x="50%" y="50%" fill="#8a8a8a" font-size="16" dominant-baseline="middle" text-anchor="middle">No Image</text></svg>');
        el.append(img);
        el.append('<div class="title">' + _.escape(p.get('name')) + '</div>');
        el.append('<div class="muted small">' + _.escape(p.get('description') || '') + '</div>');
        el.append('<div class="price">₱ ' + formatCurrency(p.get('price')) + '</div>');
        var buyBtn = $('<button>Buy</button>');
        buyBtn.on('click', _.bind(function () { this.addToCart(p); }, this));
        el.append(buyBtn);
        this.$storeGrid.append(el);
      }, this);
    },

    // --- Cart ---
    addToCart: function (product) {
      if (product.get('stock') <= 0) { alert('Out of stock'); return; }
      var id = product.get('id');
      var current = cart.items[id] || 0; cart.items[id] = current + 1; this.renderCart();
    },
    renderCart: function () {
      var $c = this.$cartItems; $c.empty();
      var total = 0; var count = 0;
      _.each(cart.items, function (qty, pid) {
        var p = products.findWhere({ id: pid });
        if (!p) return;
        var line = $('<div class="flex" style="padding:6px;border-bottom:1px solid #111"></div>');
        line.append('<div style="width:56px"><img src="' + (p.get('image') || '') + '" style="width:48px;height:48px;object-fit:cover;border-radius:6px"></div>');
        line.append('<div><div>' + _.escape(p.get('name')) + '</div><div class="muted small">₱ ' + formatCurrency(p.get('price')) + ' · qty ' + qty + '</div></div>');
        var remove = $('<button style="background:#a00;color:#fff">-</button>');
        remove.on('click', function () { cart.items[pid] -= 1; if (cart.items[pid] <= 0) delete cart.items[pid]; appView.renderCart(); });
        var add = $('<button>+</button>'); add.on('click', function () { if (p.get('stock') > (cart.items[pid] || 0)) { cart.items[pid] += 1; appView.renderCart(); } else alert('Not enough stock'); });
        line.append('<div class="spacer"></div>');
        line.append(remove).append(add);
        $c.append(line);
        total += p.get('price') * qty; count += qty;
      });
      this.$cartCount.text(count);
      this.$cartTotal.text(formatCurrency(total));
    },

    onCheckout: function () {
      if (_.isEmpty(cart.items)) { alert('Cart is empty'); return; }
      var clientId = $('#clientId').val();
      var client = clients.get(clientId) || clients.findWhere({ name: $('#cname').val() });
      if (!client) { if (!confirm('No client selected. Save current client info?')) return; $('#clientForm').submit(); client = clients.last(); }

      // process purchase: deduct stock
      _.each(cart.items, function (qty, pid) {
        var p = products.findWhere({ id: pid }); if (!p) return;
        p.set('stock', Math.max(0, p.get('stock') - qty));
      });
      products.save();
      var summary = 'Bought ' + _.reduce(cart.items, function (m, v, k) { return m + (v + ' x ' + (products.findWhere({ id: k }) ? products.findWhere({ id: k }).get('name') : '?') + '; '); }, '');
      this.$lastPurchase.text(summary);
      cart.items = {}; this.renderCart(); this.renderProducts();
      alert('Checkout completed');
    },

    // --- Product form ---
    onSaveProduct: function (e) { e.preventDefault();
      var id = $('#productId').val();
      var name = $('#pname').val(); var price = parseFloat($('#pprice').val()) || 0; var stock = parseInt($('#pstock').val()) || 0; var desc = $('#pdesc').val();
      var file = $('#pimage')[0].files[0];
      var afterSave = _.bind(function (imgData) {
        if (id) {
          var m = products.findWhere({ id: id }); if (m) { m.set({ name: name, price: price, stock: stock, description: desc }); if (imgData) m.set('image', imgData); }
        } else {
          var model = new Product({ name: name, price: price, stock: stock, description: desc }); if (imgData) model.set('image', imgData); products.add(model);
        }
        products.save(); this.resetProductForm(); this.renderProducts();
      }, this);

      if (file) {
        var reader = new FileReader();
        reader.onload = function (ev) { afterSave(ev.target.result); };
        reader.readAsDataURL(file);
      } else { afterSave(); }
    },

    loadProductToForm: function (model) {
      $('#productId').val(model.get('id')); $('#pname').val(model.get('name')); $('#pprice').val(model.get('price'));
      $('#pstock').val(model.get('stock')); $('#pdesc').val(model.get('description'));
    },
    resetProductForm: function () { $('#productForm')[0].reset(); $('#productId').val(''); },

    onSearch: function () { var q = $('#search').val().toLowerCase(); this.$productList.empty(); products.each(function (p) { if (p.get('name').toLowerCase().indexOf(q) !== -1 || (p.get('description') || '').toLowerCase().indexOf(q) !== -1) { var v = new ProductItemView({ model: p }); this.$productList.append(v.render().el); } }, this); },

    // --- Clients area ---
    renderClients: function () { this.$clientList.empty(); clients.each(function (c) {
      var el = $('<div class="client-item"></div>');
      el.append('<div style="display:flex;justify-content:space-between"><strong>' + _.escape(c.get('name')) + '</strong><div><button class="use">Use</button> <button class="del" style="background:#a00;color:#fff">Del</button></div></div>');
      el.append('<div class="muted small">' + _.escape(c.get('address')) + '</div>');
      el.append('<div class="muted small">Card: ' + _.escape(maskCard(c.get('card'))) + '</div>');
      el.find('.use').on('click', _.bind(function () { this.populateClientForm(c); }, this));
      el.find('.del').on('click', _.bind(function () { if (confirm('Delete client?')) { clients.remove(c); } }, this));
      this.$clientList.append(el);
    }, this);
    },
    onSaveClient: function (e) { e.preventDefault(); var id = $('#clientId').val(); var name = $('#cname').val(); var card = $('#ccard').val(); var address = $('#caddress').val(); if (!name || !card) { alert('Name and card required'); return; }
      if (id) { var m = clients.get(id); if (m) { m.set({ name: name, card: card, address: address }); } }
      else { clients.add(new Client({ name: name, card: card, address: address })); }
      clients.save(); this.resetClientForm();
    },
    populateClientForm: function (m) { $('#clientId').val(m.get('id')); $('#cname').val(m.get('name')); $('#ccard').val(m.get('card')); $('#caddress').val(m.get('address')); },
    resetClientForm: function () { $('#clientForm')[0].reset(); $('#clientId').val(''); }
  });

  function maskCard(c) { if (!c) return ''; return '**** **** **** ' + (String(c).slice(-4)); }

  var appView = new AppView();

  // expose small API for manual testing in console
  window.app = { products: products, clients: clients, cart: cart };
})();
