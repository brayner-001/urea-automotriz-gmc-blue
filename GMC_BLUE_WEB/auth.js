/* =========================================================
   GMC BLUE · AUTENTICACIÓN SUPABASE
   La publishable key es pública; los permisos reales dependen de RLS.
   ========================================================= */
(() => {
  const GMC_IGV_RATE = 0.18;
  const moneyWithTax = value => 'S/ ' + Number(value || 0).toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const taxInclusiveBreakdown = gross => {
    const total = Math.max(0, Number(gross) || 0);
    const net = total / (1 + GMC_IGV_RATE);
    return { net, tax: total - net, total };
  };
  const PROJECT_URL = 'https://agogxfbehbnfdoqgoocf.supabase.co';
  const PUBLISHABLE_KEY = 'sb_publishable_0mrwTwSjxxOZ9y_MbLyWAA_sQ9-32e8';

  const authApi = window.supabase;
  const accountButton = document.getElementById('accountToggle');
  const modal = document.getElementById('accountModal');
  const closeButton = document.getElementById('accountClose');
  const loginForm = document.getElementById('loginForm');
  const signupForm = document.getElementById('signupForm');
  const authMessage = document.getElementById('authMessage');
  const accountSummary = document.getElementById('accountSummary');
  const logoutButton = document.getElementById('logoutButton');
  const viewButtons = document.querySelectorAll('[data-auth-view]');
  const supabaseStatus = document.getElementById('supabaseStatus');

  if (!authApi || !accountButton || !modal) {
    console.error('GMC BLUE: no se pudo inicializar el módulo de autenticación.');
    if (supabaseStatus) supabaseStatus.textContent = 'No se pudo cargar el servicio de autenticación.';
    return;
  }

  const client = authApi.createClient(PROJECT_URL, PUBLISHABLE_KEY, {
    auth: {
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: true
    }
  });

  // Cliente compartido de solo lectura para los módulos públicos de la web.
  window.gmcSupabaseClient = client;

  let currentUser = null;

  // Diálogos propios de GMC BLUE: reemplazan prompt/confirm del navegador.
  const actionDialog = document.getElementById('gmcActionDialog');
  const dialogTitle = document.getElementById('gmcDialogTitle');
  const dialogDescription = document.getElementById('gmcDialogDescription');
  const dialogLabel = document.getElementById('gmcDialogLabel');
  const dialogInput = document.getElementById('gmcDialogInput');
  const dialogConfirm = document.getElementById('gmcDialogConfirm');
  const dialogCancel = document.getElementById('gmcDialogCancel');
  const dialogIcon = document.getElementById('gmcDialogIcon');
  let dialogResolver = null;

  function closeActionDialog(value) {
    if (!actionDialog || actionDialog.hidden) return;
    actionDialog.hidden = true;
    const resolve = dialogResolver;
    dialogResolver = null;
    resolve?.(value);
  }

  function showActionDialog({ title, message, confirmText = 'Confirmar', cancelText = 'Volver', tone = 'default', input = false, inputLabel = '', value = '' }) {
    if (!actionDialog) return Promise.resolve(input ? null : false);
    if (dialogResolver) closeActionDialog(input ? null : false);
    dialogTitle.textContent = title;
    dialogDescription.textContent = message;
    dialogConfirm.textContent = confirmText;
    dialogCancel.textContent = cancelText;
    dialogIcon.innerHTML = tone === 'danger' ? '<i class="fa-solid fa-triangle-exclamation"></i>' : tone === 'edit' ? '<i class="fa-solid fa-pen-to-square"></i>' : '<i class="fa-solid fa-circle-question"></i>';
    dialogIcon.dataset.tone = tone;
    dialogLabel.hidden = !input;
    dialogLabel.textContent = inputLabel;
    dialogInput.hidden = !input;
    dialogInput.value = value;
    dialogInput.setAttribute('aria-label', inputLabel || 'Nombre');
    actionDialog.hidden = false;
    return new Promise(resolve => {
      dialogResolver = resolve;
      if (input) {
        dialogInput.focus();
        dialogInput.select();
      } else dialogConfirm.focus();
    });
  }

  dialogConfirm?.addEventListener('click', () => closeActionDialog(dialogInput.hidden ? true : dialogInput.value));
  dialogCancel?.addEventListener('click', () => closeActionDialog(dialogInput.hidden ? false : null));
  actionDialog?.addEventListener('click', event => { if (event.target === actionDialog) closeActionDialog(dialogInput.hidden ? false : null); });
  actionDialog?.addEventListener('keydown', event => {
    if (event.key === 'Escape') closeActionDialog(dialogInput.hidden ? false : null);
    if (event.key === 'Enter' && !dialogInput.hidden) { event.preventDefault(); closeActionDialog(dialogInput.value); }
  });

  function showMessage(message, type = 'info') {
    if (!authMessage) return;
    authMessage.textContent = message;
    authMessage.dataset.type = type;
    authMessage.hidden = !message;
  }

  function setBusy(form, busy) {
    if (!form) return;
    form.querySelectorAll('button[type="submit"]').forEach(button => {
      button.disabled = busy;
      button.dataset.originalText ||= button.textContent.trim();
      button.textContent = busy ? 'Procesando…' : button.dataset.originalText;
    });
  }

  function openModal(view = 'login') {
    modal.hidden = false;
    document.body.classList.add('account-open');
    showMessage('');
    switchView(view);
    const firstInput = modal.querySelector(view === 'signup' ? '#signupName' : '#loginEmail');
    window.setTimeout(() => firstInput?.focus(), 40);
  }

  function closeModal() {
    modal.hidden = true;
    document.body.classList.remove('account-open');
    showMessage('');
  }

  function switchView(view) {
    const signup = view === 'signup';
    loginForm.hidden = signup;
    signupForm.hidden = !signup;
    viewButtons.forEach(button => {
      const active = button.dataset.authView === view;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-selected', String(active));
    });
    showMessage('');
  }

  function updateAccountButton(user) {
    currentUser = user || null;
    const authTabs = modal.querySelector('.account-tabs');
    if (authTabs) authTabs.hidden = Boolean(user);
    if (!accountButton) return;
    const label = accountButton.querySelector('[data-account-label]');
    const icon = accountButton.querySelector('i');
    if (user) {
      if (label) label.textContent = 'Mi cuenta';
      if (icon) icon.className = 'fa-solid fa-circle-user';
      accountButton.setAttribute('aria-label', 'Abrir mi cuenta');
    } else {
      if (label) label.textContent = 'Mi cuenta';
      if (icon) icon.className = 'fa-regular fa-user';
      accountButton.setAttribute('aria-label', 'Iniciar sesión o registrarse');
    }
  }

  async function loadOrderHistory(user) {
    const list = document.getElementById('ordersList');
    const message = document.getElementById('ordersMessage');
    if (!list || !message) return;
    list.replaceChildren();
    message.textContent = 'Cargando historial…';
    // Los pedidos ocultados por el cliente desaparecen de su historial,
    // pero permanecen intactos en la base para trazabilidad administrativa.
    let hiddenOrderIds = [];
    const { data: hiddenRows, error: hiddenError } = await client
      .from('customer_hidden_orders')
      .select('order_id')
      .eq('user_id', user.id);
    if (!hiddenError) hiddenOrderIds = (hiddenRows || []).map(row => row.order_id);

    let ordersQuery = client
      .from('orders')
      .select('id,status,total,created_at,order_items(product_name,quantity,unit_price)')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(50);
    if (hiddenOrderIds.length) ordersQuery = ordersQuery.not('id', 'in', `(${hiddenOrderIds.join(',')})`);
    const { data, error } = await ordersQuery;
    if (error) {
      message.textContent = 'No se pudo cargar el historial en este momento.';
      console.warn('GMC BLUE orders:', error.message);
      return;
    }
    if (!data?.length) {
      message.textContent = 'Todavía no tienes pedidos registrados.';
      return;
    }
    message.textContent = `Últimos ${data.length} pedido(s)`;
    const statusLabels = { pending: 'Pendiente', confirmed: 'Confirmado', processing: 'En preparación', completed: 'Completado', cancelled: 'Cancelado' };
    data.forEach(order => {
      const card = document.createElement('article');
      card.className = 'order-card';
      const head = document.createElement('div'); head.className = 'order-card-head';
      const code = document.createElement('strong'); code.textContent = `Pedido #${String(order.id).slice(0,8).toUpperCase()}`;
      const status = document.createElement('span'); status.className = 'order-status'; status.textContent = statusLabels[order.status] || order.status || 'En revisión';
      status.dataset.status = order.status || '';
      head.append(code, status);
      const meta = document.createElement('div'); meta.className = 'order-card-meta';
      const date = order.created_at ? new Date(order.created_at).toLocaleString('es-PE') : 'Fecha no disponible';
      meta.textContent = `${date} · Total referencial: S/ ${Number(order.total || 0).toLocaleString('es-PE',{minimumFractionDigits:2,maximumFractionDigits:2})}`;
      const detail = document.createElement('div');
      detail.className = 'order-detail';
      detail.hidden = true;
      detail.setAttribute('aria-label', 'Detalle del pedido');
      const items = document.createElement('div'); items.className = 'order-detail-items';
      const orderItems = Array.isArray(order.order_items) ? order.order_items : [];
      if (orderItems.length) {
        orderItems.forEach(item => {
          const line = document.createElement('div');
          line.className = 'order-detail-line';
          const name = document.createElement('span');
          name.textContent = `${item.product_name || 'Producto'} × ${Number(item.quantity) || 0}`;
          const subtotal = document.createElement('strong');
          subtotal.textContent = `S/ ${(Number(item.unit_price || 0) * Number(item.quantity || 0)).toLocaleString('es-PE',{minimumFractionDigits:2,maximumFractionDigits:2})}`;
          line.append(name, subtotal);
          items.append(line);
        });
      } else {
        items.textContent = 'Sin detalle disponible';
      }
      detail.append(items);
      const orderTax = taxInclusiveBreakdown(order.total || 0);
      const orderTaxRows = document.createElement('div');
      orderTaxRows.className = 'account-tax-breakdown';
      const orderNetRow = document.createElement('div');
      orderNetRow.innerHTML = `<span>Subtotal (sin IGV)</span><strong>${moneyWithTax(orderTax.net)}</strong>`;
      const orderIgvRow = document.createElement('div');
      orderIgvRow.innerHTML = `<span>IGV incluido (18%)</span><strong>${moneyWithTax(orderTax.tax)}</strong>`;
      orderTaxRows.append(orderNetRow, orderIgvRow);
      const orderTotal = document.createElement('div');
      orderTotal.className = 'account-total-row';
      orderTotal.innerHTML = `<span>Total del pedido · IGV incluido</span><strong>${moneyWithTax(orderTax.total)}</strong>`;
      const actions = document.createElement('div'); actions.className = 'order-card-actions';
      const detailButton = document.createElement('button');
      detailButton.type = 'button';
      detailButton.dataset.orderDetailToggle = order.id;
      detailButton.innerHTML = '<i class="fa-regular fa-eye" aria-hidden="true"></i> Ver detalle';
      actions.append(detailButton);
      const whatsappButton = document.createElement('button');
      whatsappButton.type = 'button';
      whatsappButton.dataset.orderWhatsapp = order.id;
      whatsappButton.innerHTML = '<i class="fa-brands fa-whatsapp" aria-hidden="true"></i> WhatsApp';
      actions.append(whatsappButton);
      // El cliente solo puede quitar del historial pedidos ya cancelados.
      // Los pedidos activos o completados no muestran esta acción.
      if (order.status === 'cancelled') {
        const hideButton = document.createElement('button');
        hideButton.type = 'button';
        hideButton.dataset.orderHide = order.id;
        hideButton.innerHTML = '<i class="fa-regular fa-trash-can" aria-hidden="true"></i> Quitar del historial';
        hideButton.className = 'order-hide-button';
        actions.append(hideButton);
      }
      if (order.status === 'pending') {
        const cancelButton = document.createElement('button');
        cancelButton.type = 'button';
        cancelButton.dataset.orderCancel = order.id;
        cancelButton.innerHTML = '<i class="fa-solid fa-ban" aria-hidden="true"></i> Cancelar pedido';
        cancelButton.className = 'order-cancel-button';
        actions.append(cancelButton);
      }
      card.append(head, meta, orderTaxRows, orderTotal, detail, actions);
      list.append(card);
    });
  }

  document.getElementById('ordersList')?.addEventListener('click', async event => {
    const detailButton = event.target.closest('[data-order-detail-toggle]');
    const cancelButton = event.target.closest('[data-order-cancel]');
    const whatsappButton = event.target.closest('[data-order-whatsapp]');
    const hideButton = event.target.closest('[data-order-hide]');
    if (whatsappButton) {
      const orderId = whatsappButton.dataset.orderWhatsapp;
      const card = whatsappButton.closest('.order-card');
      const detailText = card?.querySelector('.order-detail-items');
      const orderCode = card?.querySelector('.order-card-head strong')?.textContent || 'Pedido GMC BLUE';
      const metaText = card?.querySelector('.order-card-meta')?.textContent || '';
      const statusText = card?.querySelector('.order-status')?.textContent || '';
      const lines = Array.from(detailText?.querySelectorAll('.order-detail-line') || [])
        .map(line => `• ${line.children[0]?.textContent || 'Producto'} — ${line.children[1]?.textContent || ''}`);
      const totalText = card?.querySelector('.account-total-row strong')?.textContent || '';
      const message = `Hola, GMC BLUE. Deseo retomar la coordinación de mi ${orderCode}.\\n${metaText}\\nEstado: ${statusText}\\n\\n${lines.join('\\n') || 'Solicito revisar el detalle de mi pedido.'}\\n\\n${totalText ? `Total: ${totalText}\\n` : ''}Por favor, ayúdenme con la disponibilidad y coordinación.`;
      if (typeof window.openWhatsApp === 'function') window.openWhatsApp(message);
      else window.open(`https://wa.me/573159056227?text=${encodeURIComponent(message)}`, '_blank', 'noopener,noreferrer');
      return;
    }
    if (hideButton) {
      const orderId = hideButton.dataset.orderHide;
      if (!currentUser || !orderId) return;
      if (!await showActionDialog({ title: 'Quitar pedido del historial', message: 'El pedido dejará de aparecer en tu cuenta, pero GMC BLUE conservará el registro administrativo. Esta acción no se puede deshacer desde tu cuenta.', confirmText: 'Quitar del historial', tone: 'danger' })) return;
      hideButton.disabled = true;
      hideButton.textContent = 'Eliminando…';
      const { error } = await client.from('customer_hidden_orders').insert({ user_id: currentUser.id, order_id: orderId });
      if (error) {
        console.warn('GMC BLUE hide order:', error.message);
        hideButton.disabled = false;
        hideButton.innerHTML = '<i class="fa-regular fa-trash-can" aria-hidden="true"></i> Quitar del historial';
        showMessage('No se pudo ocultar el pedido. Comprueba que aplicaste supabase/ocultar_pedidos_historial.sql.', 'error');
        return;
      }
      await loadOrderHistory(currentUser);
      showMessage('Pedido eliminado de tu historial. El registro administrativo se conserva.', 'success');
      return;
    }
    if (detailButton) {
      const card = detailButton.closest('.order-card');
      const detail = card?.querySelector('.order-detail');
      if (!detail) return;
      detail.hidden = !detail.hidden;
      detailButton.innerHTML = detail.hidden ? '<i class="fa-regular fa-eye" aria-hidden="true"></i> Ver detalle' : '<i class="fa-regular fa-eye-slash" aria-hidden="true"></i> Ocultar detalle';
      detailButton.setAttribute('aria-expanded', String(!detail.hidden));
      return;
    }
    if (cancelButton) {
      const orderId = cancelButton.dataset.orderCancel;
      if (!currentUser || !orderId) return;
      if (!await showActionDialog({ title: 'Cancelar pedido', message: '¿Confirmas que deseas cancelar este pedido pendiente? El pedido seguirá visible en tu historial con el estado Cancelado.', confirmText: 'Sí, cancelar', tone: 'danger' })) return;
      cancelButton.disabled = true;
      cancelButton.textContent = 'Cancelando…';
      const { error } = await client.rpc('gmc_cancel_order', { p_order_id: orderId });
      if (error) {
        console.warn('GMC BLUE cancel order:', error.message);
        cancelButton.disabled = false;
        cancelButton.innerHTML = '<i class="fa-solid fa-ban" aria-hidden="true"></i> Cancelar pedido';
        showMessage('No se pudo cancelar el pedido. Comprueba que esté pendiente y que la función gmc_cancel_order esté instalada en Supabase.', 'error');
        return;
      }
      await loadOrderHistory(currentUser);
      showMessage('Pedido cancelado. Se conserva en tu historial.', 'success');
    }
  });

  async function loadAccountDetails(user) {
    if (!user) {
      accountSummary.hidden = true;
      return;
    }
    const name = user.user_metadata?.full_name || 'Cliente GMC BLUE';
    const email = user.email || '';
    const nameNode = document.getElementById('accountName');
    const emailNode = document.getElementById('accountEmail');
    const roleNode = document.getElementById('accountRole');
    if (nameNode) nameNode.textContent = name;
    if (emailNode) emailNode.textContent = email;
    if (roleNode) roleNode.textContent = 'Cuenta autenticada';

    // La consulta respeta RLS: el usuario solo podrá leer su propio rol.
    const { data: roleData, error: roleError } = await client
      .from('user_roles')
      .select('role')
      .eq('user_id', user.id)
      .maybeSingle();
    if (!roleError && roleData?.role && roleNode) {
      roleNode.textContent = roleData.role === 'admin' ? 'Administrador' : 'Cliente';
    }
    accountSummary.hidden = false;
    const authTabs = modal.querySelector('.account-tabs');
    if (authTabs) authTabs.hidden = true;
    await loadOrderHistory(user);
    await loadSavedLists(user);
    loginForm.hidden = true;
    signupForm.hidden = true;
    viewButtons.forEach(button => button.classList.remove('is-active'));
    showMessage('Has iniciado sesión correctamente.', 'success');
  }

  // Listas guardadas: se crean únicamente cuando el cliente lo solicita desde el carrito.
  const savedListsMessage = document.getElementById('savedListsMessage');
  const savedListsContainer = document.getElementById('savedListsList');
  const saveListButton = document.getElementById('cartSaveList');

  let savedListsCache = [];

  function savedListsNotice(message, isError = false) {
    if (!savedListsMessage) return;
    savedListsMessage.textContent = message;
    savedListsMessage.dataset.type = isError ? 'error' : 'info';
  }

  async function loadSavedLists(user) {
    if (!savedListsContainer || !savedListsMessage) return;
    savedListsContainer.replaceChildren();
    savedListsNotice('Cargando listas guardadas…');
    const { data, error } = await client
      .from('saved_lists')
      .select('id,name,created_at,updated_at,saved_list_items(id,product_id,sku,product_name,quantity)')
      .eq('user_id', user.id)
      .order('created_at', { ascending: true });
    if (error) {
      savedListsNotice('No se pudieron cargar las listas. Si aún no activaste esta función, aplica el archivo supabase/listas_guardadas.sql.', true);
      console.warn('GMC BLUE saved lists:', error.message);
      return;
    }
    savedListsCache = Array.isArray(data) ? data : [];
    const savedProductIds = [...new Set(savedListsCache.flatMap(list =>
      (Array.isArray(list.saved_list_items) ? list.saved_list_items : [])
        .map(item => item.product_id).filter(Boolean)
    ))];
    let currentProductsById = new Map();
    if (savedProductIds.length) {
      const { data: currentProducts, error: currentProductsError } = await client
        .from('products').select('id,price,active').in('id', savedProductIds);
      if (!currentProductsError) currentProductsById = new Map((currentProducts || []).map(product => [product.id, product]));
    }
    if (!data?.length) {
      savedListsNotice('Todavía no guardaste listas. Puedes guardar una desde tu carrito cuando la necesites.');
      return;
    }
    savedListsNotice(`${data.length} lista(s) guardada(s)`);
    data.forEach((list, index) => {
      const card = document.createElement('article');
      card.className = 'saved-list-card';
      const heading = document.createElement('div');
      heading.className = 'saved-list-head';
      const title = document.createElement('strong');
      title.textContent = `${index + 1}. ${list.name}`;
      const count = document.createElement('span');
      const items = Array.isArray(list.saved_list_items) ? list.saved_list_items : [];
      count.textContent = `${items.length} producto(s)`;
      heading.append(title, count);
      const detail = document.createElement('p');
      detail.className = 'saved-list-items-summary';
      detail.textContent = items.map(item => `${item.product_name} × ${item.quantity}`).join(' · ') || 'Lista vacía';
      const currentSubtotal = items.reduce((sum, item) => {
        const product = item.product_id ? currentProductsById.get(item.product_id) : null;
        return sum + (product?.active ? Number(product.price || 0) * Number(item.quantity || 0) : 0);
      }, 0);
      const unavailableCount = items.filter(item => {
        const product = item.product_id ? currentProductsById.get(item.product_id) : null;
        return !product || !product.active;
      }).length;
      const listTax = taxInclusiveBreakdown(currentSubtotal);
      const listTaxRows = document.createElement('div');
      listTaxRows.className = 'account-tax-breakdown saved-list-tax';
      const listNetRow = document.createElement('div');
      listNetRow.innerHTML = `<span>Subtotal (sin IGV)</span><strong>${moneyWithTax(listTax.net)}</strong>`;
      const listIgvRow = document.createElement('div');
      listIgvRow.innerHTML = `<span>IGV incluido (18%)</span><strong>${moneyWithTax(listTax.tax)}</strong>`;
      listTaxRows.append(listNetRow, listIgvRow);
      const totalRow = document.createElement('div');
      totalRow.className = 'account-total-row saved-list-total';
      const totalLabel = document.createElement('span');
      totalLabel.textContent = `Total referencial · IGV incluido${unavailableCount ? ` · ${unavailableCount} producto(s) no disponible(s)` : ''}`;
      const totalValue = document.createElement('strong');
      totalValue.textContent = `S/ ${currentSubtotal.toLocaleString('es-PE',{minimumFractionDigits:2,maximumFractionDigits:2})}`;
      totalRow.append(totalLabel, totalValue);
      const actions = document.createElement('div');
      actions.className = 'saved-list-actions';
      const loadBtn = document.createElement('button');
      loadBtn.type = 'button';
      loadBtn.dataset.savedListLoad = list.id;
      loadBtn.innerHTML = '<i class="fa-solid fa-cart-plus" aria-hidden="true"></i> Cargar al carrito';
      const renameBtn = document.createElement('button');
      renameBtn.type = 'button';
      renameBtn.dataset.savedListRename = list.id;
      renameBtn.innerHTML = '<i class="fa-solid fa-pen" aria-hidden="true"></i> Renombrar';
      const deleteBtn = document.createElement('button');
      deleteBtn.type = 'button';
      deleteBtn.dataset.savedListDelete = list.id;
      deleteBtn.innerHTML = '<i class="fa-regular fa-trash-can" aria-hidden="true"></i> Eliminar';
      actions.append(loadBtn, renameBtn, deleteBtn);
      card.append(heading, detail, listTaxRows, totalRow, actions);
      savedListsContainer.append(card);
    });
  }

  savedListsContainer?.addEventListener('click', async event => {
    const loadBtn = event.target.closest('[data-saved-list-load]');
    const renameBtn = event.target.closest('[data-saved-list-rename]');
    const deleteBtn = event.target.closest('[data-saved-list-delete]');
    const listId = loadBtn?.dataset.savedListLoad || renameBtn?.dataset.savedListRename || deleteBtn?.dataset.savedListDelete;
    if (!listId || !currentUser) return;
    const clientNow = client;
    if (loadBtn) {
      const { data: items, error } = await clientNow.from('saved_list_items')
        .select('product_id,sku,product_name,quantity').eq('list_id', listId);
      if (error) return showMessage('No se pudo cargar esa lista. Inténtalo nuevamente.', 'error');
      if (typeof window.gmcMergeSavedListIntoCart !== 'function') return showMessage('El carrito aún no está listo. Recarga la página.', 'error');
      const result = window.gmcMergeSavedListIntoCart(items || []);
      if (!result.added) showMessage('No se encontró ningún producto activo de esa lista en el catálogo actual.', 'error');
      else showMessage(`Se cargaron ${result.added} producto(s) al carrito. ${result.skipped?.length ? `${result.skipped.length} producto(s) no están activos en el catálogo. ` : ''}Revisa cantidades y precios actuales antes de continuar.`, 'success');
      if (result.skipped?.length) console.info('GMC BLUE: productos de lista no activos/no encontrados:', result.skipped);
    } else if (renameBtn) {
      const { data: list, error: fetchError } = await clientNow.from('saved_lists').select('name').eq('id', listId).single();
      if (fetchError) return showMessage('No se pudo leer el nombre de la lista.', 'error');
      const newName = await showActionDialog({ title: 'Renombrar lista', message: 'Escribe un nombre fácil de reconocer para tu próxima compra.', confirmText: 'Guardar nombre', tone: 'edit', input: true, inputLabel: 'Nombre de la lista', value: list.name });
      if (newName === null) return;
      const cleanName = newName.trim();
      if (!cleanName || cleanName.length > 80) return showMessage('El nombre debe tener entre 1 y 80 caracteres.', 'error');
      const { error } = await clientNow.from('saved_lists').update({ name: cleanName }).eq('id', listId);
      if (error) return showMessage('No se pudo renombrar la lista.', 'error');
      await loadSavedLists(currentUser);
      showMessage('Lista renombrada.', 'success');
    } else if (deleteBtn) {
      if (!await showActionDialog({ title: 'Eliminar lista guardada', message: 'Se eliminará esta lista y sus productos guardados. Tus pedidos y el carrito no se modificarán.', confirmText: 'Eliminar lista', tone: 'danger' })) return;
      const { error } = await clientNow.from('saved_lists').delete().eq('id', listId);
      if (error) return showMessage('No se pudo eliminar la lista.', 'error');
      await loadSavedLists(currentUser);
      showMessage('Lista eliminada. Tu historial de pedidos no fue afectado.', 'success');
    }
  });


  saveListButton?.addEventListener('click', async () => {
    if (!currentUser) {
      openModal('login');
      showMessage('Para guardar listas, inicia sesión o crea una cuenta. Tu carrito se conservará.', 'info');
      return;
    }
    const cart = window.gmcGetCartSnapshot?.() || [];
    if (!cart.length) return showMessage('Tu carrito está vacío. Agrega productos antes de guardar una lista.', 'error');
    if (window.gmcCatalogSyncStatus !== 'ready' || cart.some(item => !item.productId)) {
      return showMessage('Estamos sincronizando el catálogo. Espera unos segundos y vuelve a intentarlo.', 'error');
    }
    const existing = savedListsCache.length ? savedListsCache : [];
    const usedNumbers = existing.map(list => {
      const match = String(list.name || '').match(/^lista\s+(\d+)$/i);
      return match ? Number(match[1]) : 0;
    });
    const nextNumber = Math.max(existing.length, 0, ...usedNumbers) + 1;
    const name = await showActionDialog({ title: 'Guardar lista de productos', message: 'Guarda esta selección para recuperarla rápidamente en tu próxima compra. El carrito no se vaciará y no se creará ningún pedido.', confirmText: 'Guardar lista', tone: 'edit', input: true, inputLabel: 'Nombre de la lista', value: `Lista ${nextNumber}` });
    if (name === null) return;
    const cleanName = name.trim();
    if (!cleanName || cleanName.length > 80) return showMessage('El nombre debe tener entre 1 y 80 caracteres.', 'error');
    saveListButton.disabled = true;
    const originalText = saveListButton.textContent;
    saveListButton.textContent = 'Guardando lista…';
    const { data: listId, error } = await client.rpc('gmc_save_list', {
      p_name: cleanName,
      p_items: cart.map(item => ({ product_id: item.productId, quantity: item.qty }))
    });
    saveListButton.disabled = false;
    saveListButton.textContent = originalText;
    if (error) {
      console.error('GMC BLUE save list:', error.message);
      showMessage(`No se pudo guardar la lista. ${error.message.includes('saved_lists') || error.message.includes('gmc_save_list') ? 'Confirma que aplicaste supabase/listas_guardadas.sql en Supabase.' : 'Inténtalo nuevamente.'}`, 'error');
      return;
    }
    if (!listId) return showMessage('Supabase no devolvió el identificador de la lista. Inténtalo nuevamente.', 'error');
    showMessage('¡Lista guardada! Tu carrito y tus pedidos no se modificaron.', 'success');
    await loadSavedLists(currentUser);
  });

  accountButton.addEventListener('click', async () => {
    if (currentUser) {
      openModal('login');
      await loadAccountDetails(currentUser);
    } else {
      accountSummary.hidden = true;
      openModal('login');
    }
  });

  closeButton?.addEventListener('click', closeModal);
  modal.addEventListener('click', event => {
    if (event.target === modal) closeModal();
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !modal.hidden) closeModal();
  });
  viewButtons.forEach(button => button.addEventListener('click', () => {
    accountSummary.hidden = true;
    switchView(button.dataset.authView);
  }));

  signupForm?.addEventListener('submit', async event => {
    event.preventDefault();
    showMessage('');
    const fullName = document.getElementById('signupName').value.trim();
    const email = document.getElementById('signupEmail').value.trim();
    const password = document.getElementById('signupPassword').value;
    if (!fullName) return showMessage('Escribe tu nombre completo.', 'error');
    if (password.length < 8) return showMessage('La contraseña debe tener al menos 8 caracteres.', 'error');

    setBusy(signupForm, true);
    const { data, error } = await client.auth.signUp({
      email,
      password,
      options: { data: { full_name: fullName } }
    });
    setBusy(signupForm, false);

    if (error) return showMessage(error.message, 'error');
    if (data.session && data.user) {
      await loadAccountDetails(data.user);
      return showMessage('Tu cuenta GMC BLUE está lista.', 'success');
    }
    showMessage('Registro recibido. Revisa tu correo para confirmar la cuenta y luego inicia sesión.', 'success');
    signupForm.reset();
    switchView('login');
  });

  loginForm?.addEventListener('submit', async event => {
    event.preventDefault();
    showMessage('');
    const email = document.getElementById('loginEmail').value.trim();
    const password = document.getElementById('loginPassword').value;
    setBusy(loginForm, true);
    const { data, error } = await client.auth.signInWithPassword({ email, password });
    setBusy(loginForm, false);
    if (error) return showMessage(error.message, 'error');
    await loadAccountDetails(data.user);
  });

  logoutButton?.addEventListener('click', async () => {
    logoutButton.disabled = true;
    const { error } = await client.auth.signOut();
    logoutButton.disabled = false;
    if (error) return showMessage(error.message, 'error');
    accountSummary.hidden = true;
    showMessage('Sesión cerrada correctamente.', 'success');
    updateAccountButton(null);
    const authTabs = modal.querySelector('.account-tabs');
    if (authTabs) authTabs.hidden = false;
    switchView('login');
  });

  client.auth.getSession().then(({ data, error }) => {
    if (error) console.warn('GMC BLUE Auth:', error.message);
    const user = data?.session?.user || null;
    updateAccountButton(user);
  });

  client.auth.onAuthStateChange((_event, session) => {
    updateAccountButton(session?.user || null);
  });

  if (supabaseStatus) supabaseStatus.textContent = 'Servicio de autenticación conectado.';
})();
