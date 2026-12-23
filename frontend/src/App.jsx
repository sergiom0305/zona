import { useCallback, useEffect, useState } from 'react';
import './App.css';

const MAX_COP = 2000000;
const MONTHLY_INTEREST_RATE = 0.02;
const MAX_INSTALLMENTS = 6;
const API_URL = import.meta.env.DEV ? 'http://localhost:3001' : 'https://zonacash.onrender.com';
const menuPages = [
  { id: 'inicio', label: 'Inicio' },
  { id: 'prestamos', label: 'Préstamos' },
  { id: 'mercado', label: 'Mercado del hogar' },
  { id: 'historial', label: 'Historial de solicitudes' },
];
const getPageFromHash = () => {
  const pageId = window.location.hash.slice(1);
  return menuPages.some((page) => page.id === pageId) ? pageId : 'inicio';
};

const getTodayISODate = () => {
  const today = new Date();
  const month = String(today.getMonth() + 1).padStart(2, '0');
  const day = String(today.getDate()).padStart(2, '0');
  return `${today.getFullYear()}-${month}-${day}`;
};

const fetchRequestHistory = async (token) => {
  const response = await fetch(`${API_URL}/api/requests`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.mensaje || 'No se pudo cargar el historial.');
  return data;
};

const createRequest = async (token, request) => {
  const response = await fetch(`${API_URL}/api/requests`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(request),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.mensaje || 'No se pudo guardar la solicitud.');
  return data;
};

function App() {
  const [showFormPage, setShowFormPage] = useState(false);
  const [activePage, setActivePage] = useState(getPageFromHash);
  const [menuOpen, setMenuOpen] = useState(false);
  const [valor, setValor] = useState('');
  const [cuotas, setCuotas] = useState('1');
  const [aceptaTerminos, setAceptaTerminos] = useState(false);
  const [cedula, setCedula] = useState('');
  const [fechaExpedicion, setFechaExpedicion] = useState('');
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const [loading, setLoading] = useState(false);
  const [empleadoData, setEmpleadoData] = useState(null);
  const [profileToken, setProfileToken] = useState('');
  const [loginNotice, setLoginNotice] = useState('');
  const [pendingPurchaseId, setPendingPurchaseId] = useState(null);
  const [purchaseProduct, setPurchaseProduct] = useState(null);
  const [purchaseInstallments, setPurchaseInstallments] = useState('1');
  const [purchaseTermsAccepted, setPurchaseTermsAccepted] = useState(false);
  const [purchaseReviewing, setPurchaseReviewing] = useState(false);
  const [purchaseSubmitted, setPurchaseSubmitted] = useState(false);
  const [purchaseError, setPurchaseError] = useState('');
  const [requestHistory, setRequestHistory] = useState([]);
  const [requestHistoryError, setRequestHistoryError] = useState('');
  const [marketProducts, setMarketProducts] = useState([]);
  const [productsLoading, setProductsLoading] = useState(true);
  const [productsError, setProductsError] = useState('');
  const [marketSearch, setMarketSearch] = useState('');
  const [selectedMarketCategory, setSelectedMarketCategory] = useState('Todas');
  const [adminPanelOpen, setAdminPanelOpen] = useState(false);
  const [adminToken, setAdminToken] = useState('');
  const [adminUsername, setAdminUsername] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [adminLoading, setAdminLoading] = useState(false);
  const [adminError, setAdminError] = useState('');
  const [adminSuccess, setAdminSuccess] = useState('');
  const [editingProductId, setEditingProductId] = useState(null);
  const [productForm, setProductForm] = useState({
    name: '',
    category: '',
    price: '',
    description: '',
    details: '',
  });
  const [productImageData, setProductImageData] = useState('');
  const [existingProductImage, setExistingProductImage] = useState('');
  const [isCustomCategory, setIsCustomCategory] = useState(false);

  const refreshMarketProducts = useCallback(async () => {
    setProductsLoading(true);
    setProductsError('');
    try {
      const response = await fetch(`${API_URL}/api/products`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.mensaje || 'No se pudo cargar el catálogo.');
      setMarketProducts(data);
    } catch (requestError) {
      console.error('Error al cargar productos:', requestError);
      setProductsError(requestError.message || 'No se pudo conectar con el catálogo.');
    } finally {
      setProductsLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch(`${API_URL}/api/products`)
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.mensaje || 'No se pudo cargar el catálogo.');
        return data;
      })
      .then((products) => {
        if (active) setMarketProducts(products);
      })
      .catch((requestError) => {
        console.error('Error al cargar productos:', requestError);
        if (active) setProductsError(requestError.message || 'No se pudo conectar con el catálogo.');
      })
      .finally(() => {
        if (active) setProductsLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const handleLoginSubmit = async (event) => {
    event.preventDefault();
    
    if (!cedula.trim() || !fechaExpedicion) {
      setError(!cedula.trim()
        ? 'Por favor ingresa tu cédula'
        : 'Por favor ingresa la fecha de expedición de tu cédula');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const response = await fetch(`${API_URL}/api/validar-cedula`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          cedula: cedula.trim(),
          fechaExpedicion,
        })
      });

      const data = await response.json();

      if (data.valido) {
        setError('');
        setLoginNotice('');
        setEmpleadoData(data.empleado);
        setProfileToken(data.token);
        try {
          setRequestHistory(await fetchRequestHistory(data.token));
          setRequestHistoryError('');
        } catch (requestError) {
          console.error('Error al cargar el historial:', requestError);
          setRequestHistory([]);
          setRequestHistoryError(requestError.message || 'No se pudo cargar el historial.');
        }
        if (pendingPurchaseId) {
          const product = marketProducts.find((item) => item.id === pendingPurchaseId);
          setPurchaseProduct(product);
          setPurchaseInstallments('1');
          setPurchaseTermsAccepted(false);
          setPurchaseReviewing(false);
          setPurchaseSubmitted(false);
          setPurchaseError('');
          setPendingPurchaseId(null);
          setShowFormPage(false);
          selectPage('mercado');
        } else {
          setShowFormPage(true);
        }
      } else {
        setError(data.mensaje);
      }
    } catch (err) {
      console.error('Error:', err);
      setError('Error al conectar con el servidor. Asegúrate de que el backend está ejecutándose.');
    } finally {
      setLoading(false);
    }
  };

  const handleBack = () => {
    setShowFormPage(false);
    setCedula('');
    setFechaExpedicion('');
    setValor('');
    setCuotas('1');
    setAceptaTerminos(false);
    setError('');
    setSubmitted(false);
    setReviewing(false);
    setProfileToken('');
    setEmpleadoData(null);
  };

  useEffect(() => {
    const closeMenuOnEscape = (event) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };
    const syncPageWithHash = () => setActivePage(getPageFromHash());

    window.addEventListener('keydown', closeMenuOnEscape);
    window.addEventListener('hashchange', syncPageWithHash);
    window.addEventListener('popstate', syncPageWithHash);
    return () => {
      window.removeEventListener('keydown', closeMenuOnEscape);
      window.removeEventListener('hashchange', syncPageWithHash);
      window.removeEventListener('popstate', syncPageWithHash);
    };
  }, []);

  const selectPage = (pageId) => {
    setActivePage(pageId);
    setMenuOpen(false);
    const pageUrl = pageId === 'inicio' ? window.location.pathname : `#${pageId}`;
    window.history.pushState(null, '', pageUrl);
  };

  const startPurchase = (productId) => {
    if (!empleadoData) {
      setPendingPurchaseId(productId);
      setLoginNotice('Ingresa y valida tu cédula para continuar con la compra.');
      selectPage('prestamos');
      return;
    }

    const product = marketProducts.find((item) => item.id === productId);
    setPurchaseProduct(product);
    setPurchaseInstallments('1');
    setPurchaseTermsAccepted(false);
    setPurchaseReviewing(false);
    setPurchaseSubmitted(false);
    setPurchaseError('');
  };

  const cancelPurchase = () => {
    setPurchaseProduct(null);
    setPurchaseInstallments('1');
    setPurchaseTermsAccepted(false);
    setPurchaseReviewing(false);
    setPurchaseSubmitted(false);
    setPurchaseError('');
  };

  const resetProductForm = () => {
    setEditingProductId(null);
    setProductForm({ name: '', category: '', price: '', description: '', details: '' });
    setProductImageData('');
    setExistingProductImage('');
    setIsCustomCategory(false);
  };

  const openAdminPanel = () => {
    cancelPurchase();
    setAdminPanelOpen(true);
    setAdminError('');
    setAdminSuccess('');
  };

  const handleAdminLogin = async (event) => {
    event.preventDefault();
    setAdminLoading(true);
    setAdminError('');

    try {
      const response = await fetch(`${API_URL}/api/admin/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: adminUsername.trim(), password: adminPassword }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.mensaje || 'No se pudo iniciar sesión.');
      setAdminToken(data.token);
      setAdminPassword('');
      setAdminError('');
      setAdminSuccess('');
    } catch (requestError) {
      console.error('Error al iniciar sesión de administrador:', requestError);
      setAdminError(requestError.message || 'No se pudo conectar con el servidor.');
    } finally {
      setAdminLoading(false);
    }
  };

  const handleProductFormChange = (event) => {
    const { name, value } = event.target;
    setProductForm((current) => ({ ...current, [name]: value }));
  };

  const handleCategorySelectChange = (event) => {
    const { value } = event.target;
    const customCategorySelected = value === '__new_category__';
    setIsCustomCategory(customCategorySelected);
    setProductForm((current) => ({
      ...current,
      category: customCategorySelected ? '' : value,
    }));
  };

  const handleProductImageChange = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowedTypes.includes(file.type)) {
      setAdminError('La foto debe estar en formato JPG, PNG o WebP.');
      event.target.value = '';
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setAdminError('La foto no puede superar los 5 MB.');
      event.target.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setProductImageData(reader.result);
        setAdminError('');
      }
    };
    reader.onerror = () => {
      console.error('No se pudo leer la imagen del producto.');
      setAdminError('No se pudo leer la foto seleccionada.');
    };
    reader.readAsDataURL(file);
  };

  const handleAdminProductSubmit = async (event) => {
    event.preventDefault();
    setAdminLoading(true);
    setAdminError('');
    setAdminSuccess('');

    const productData = {
      name: productForm.name.trim(),
      category: productForm.category.trim(),
      price: Number(productForm.price),
      description: productForm.description.trim(),
      details: productForm.details.split('\n').map((detail) => detail.trim()).filter(Boolean),
      imageData: productImageData || undefined,
    };
    const endpoint = editingProductId
      ? `${API_URL}/api/admin/products/${encodeURIComponent(editingProductId)}`
      : `${API_URL}/api/admin/products`;

    try {
      const response = await fetch(endpoint, {
        method: editingProductId ? 'PUT' : 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify(productData),
      });
      const data = response.status === 204 ? null : await response.json();
      if (!response.ok) throw new Error(data?.mensaje || 'No se pudo guardar el producto.');

      setMarketProducts((current) => (
        editingProductId
          ? current.map((product) => (product.id === data.id ? data : product))
          : [...current, data]
      ));
      setAdminSuccess(editingProductId ? 'Producto actualizado en el mercado.' : 'Producto agregado al mercado.');
      resetProductForm();
    } catch (requestError) {
      console.error('Error al guardar producto:', requestError);
      setAdminError(requestError.message || 'No se pudo conectar con el servidor.');
    } finally {
      setAdminLoading(false);
    }
  };

  const handleEditProduct = (product) => {
    setEditingProductId(product.id);
    setIsCustomCategory(false);
    setProductImageData('');
    setExistingProductImage(product.image || '');
    setProductForm({
      name: product.name,
      category: product.category,
      price: String(product.price),
      description: product.description,
      details: product.details.join('\n'),
    });
    setAdminError('');
    setAdminSuccess('');
  };

  const handleDeleteProduct = async (product) => {
    if (!window.confirm(`¿Eliminar "${product.name}" del mercado?`)) return;
    setAdminLoading(true);
    setAdminError('');
    setAdminSuccess('');

    try {
      const response = await fetch(`${API_URL}/api/admin/products/${encodeURIComponent(product.id)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      const data = response.status === 204 ? null : await response.json();
      if (!response.ok) throw new Error(data?.mensaje || 'No se pudo eliminar el producto.');

      setMarketProducts((current) => current.filter((item) => item.id !== product.id));
      setAdminSuccess('Producto eliminado del mercado.');
      if (editingProductId === product.id) resetProductForm();
      if (purchaseProduct?.id === product.id) cancelPurchase();
    } catch (requestError) {
      console.error('Error al eliminar producto:', requestError);
      setAdminError(requestError.message || 'No se pudo conectar con el servidor.');
    } finally {
      setAdminLoading(false);
    }
  };

  const handleAdminLogout = async () => {
    let logoutError = '';
    try {
      const response = await fetch(`${API_URL}/api/admin/logout`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.mensaje || 'No se pudo cerrar la sesión.');
      }
    } catch (requestError) {
      console.error('Error al cerrar sesión de administrador:', requestError);
      logoutError = requestError.message || 'No se pudo cerrar la sesión en el servidor.';
    } finally {
      setAdminToken('');
      setAdminUsername('');
      setAdminPassword('');
      setAdminError(logoutError);
      setAdminSuccess('');
      resetProductForm();
    }
  };

  const handleLogout = () => {
    setEmpleadoData(null);
    setRequestHistory([]);
    setRequestHistoryError('');
    setShowFormPage(false);
    setPendingPurchaseId(null);
    setLoginNotice('');
    setCedula('');
    setFechaExpedicion('');
    setValor('');
    setCuotas('1');
    setAceptaTerminos(false);
    setSubmitted(false);
    setReviewing(false);
    cancelPurchase();
    selectPage('inicio');
  };

  const handlePurchaseSubmit = (event) => {
    event.preventDefault();
    if (!purchaseTermsAccepted) {
      setPurchaseError('Debes aceptar las condiciones para revisar la compra.');
      return;
    }
    setPurchaseError('');
    setPurchaseReviewing(true);
  };

  const handleConfirmPurchase = async () => {
    try {
      const savedRequest = await createRequest(profileToken, {
        requestType: 'market',
        productId: purchaseProduct.id,
        amount: purchaseProduct.price,
        installments: purchaseInstallmentCount,
        monthlyPayment: purchaseMonthlyPayment,
        total: purchaseTotal,
      });
      setRequestHistory((current) => [savedRequest, ...current]);
      setPurchaseSubmitted(true);
      setPurchaseReviewing(false);
      setPurchaseError('');
    } catch (requestError) {
      console.error('Error al guardar la solicitud de compra:', requestError);
      setPurchaseError(requestError.message || 'No se pudo guardar la solicitud en el servidor.');
    }
  };

  const handleValorChange = (event) => {
    setValor(event.target.value);
    if (error) setError('');
    if (submitted) setSubmitted(false);
    setReviewing(false);
  };

  const handleFormSubmit = (event) => {
    event.preventDefault();

    if (!aceptaTerminos) {
      setError('Debes aceptar los términos y condiciones para continuar.');
      setSubmitted(false);
      return;
    }

    const numero = Number(valor);

    if (!valor || Number.isNaN(numero) || numero <= 0) {
      setError('Ingresa un valor válido en pesos colombianos.');
      setSubmitted(false);
      return;
    }

    if (numero > MAX_COP) {
      setError('El valor no puede ser mayor a $2.000.000 COP.');
      setSubmitted(false);
      return;
    }

    setError('');
    setReviewing(true);
  };

  const handleConfirmLoan = async () => {
    try {
      const savedRequest = await createRequest(profileToken, {
        requestType: 'loan',
        amount: loanAmount,
        installments: installmentCount,
        monthlyPayment,
        total: totalToPay,
      });
      setRequestHistory((current) => [savedRequest, ...current]);
      setSubmitted(true);
      setReviewing(false);
    } catch (requestError) {
      console.error('Error al guardar la solicitud de préstamo:', requestError);
      setError(requestError.message || 'No se pudo guardar la solicitud en el servidor.');
    }
  };

  const calculateInstallment = (principal, months) => {
    const rate = MONTHLY_INTEREST_RATE;
    return principal * rate / (1 - (1 + rate) ** -months);
  };

  const formatter = new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0,
  });
  const marketCategories = [...new Set(
    marketProducts
      .map((product) => product.category.trim())
      .filter(Boolean)
  )].sort((first, second) => first.localeCompare(second, 'es'));
  const searchQuery = marketSearch.trim().toLocaleLowerCase('es');
  const filteredMarketProducts = marketProducts.filter((product) => {
    const matchesCategory = selectedMarketCategory === 'Todas'
      || product.category === selectedMarketCategory;
    const searchableText = [
      product.name,
      product.category,
      product.description,
      ...product.details,
    ].join(' ').toLocaleLowerCase('es');
    return matchesCategory && searchableText.includes(searchQuery);
  });
  const loanAmount = Number(valor) || 0;
  const installmentCount = Number(cuotas);
  const monthlyPayment = loanAmount > 0
    ? Math.round(calculateInstallment(loanAmount, installmentCount))
    : 0;
  const totalToPay = monthlyPayment * installmentCount;
  const totalInterest = totalToPay - loanAmount;
  const purchaseInstallmentCount = Number(purchaseInstallments);
  const purchaseMonthlyPayment = purchaseProduct
    ? Math.round(calculateInstallment(purchaseProduct.price, purchaseInstallmentCount))
    : 0;
  const purchaseTotal = purchaseMonthlyPayment * purchaseInstallmentCount;
  const purchaseInterest = purchaseTotal - (purchaseProduct?.price || 0);

  if (showFormPage) {
    return (
      <div className="app">
        <header className="navbar">
          <div className="logo">
            <img src="/ChatGPT Image 13 ago 2026, 23_40_33.png" alt="Logo del proyecto" className="logo-image" />
          </div>
          <div className="session-controls">
            <button type="button" onClick={() => {
              setShowFormPage(false);
              selectPage('prestamos');
            }}>
              Préstamos
            </button>
            <button type="button" onClick={() => {
              setShowFormPage(false);
              selectPage('historial');
            }}>
              Historial
            </button>
            <button type="button" onClick={() => {
              setShowFormPage(false);
              selectPage('mercado');
            }}>
              Mercado
            </button>
            <button type="button" onClick={handleLogout}>Cerrar sesión</button>
          </div>
        </header>

        <main className="page-container">
          <div className="form-card loan-process-card">
            <div className="page-header">
              <p className="eyebrow">Solicitud de Préstamo</p>
              <h1>Hola {empleadoData?.nombre}</h1>
              <p>Solicita un préstamo no mayor a $2.000.000 de pesos</p>
            </div>

            {submitted ? (
              <section className="loan-confirmed" aria-live="polite">
                <div className="confirmation-mark" aria-hidden="true">✓</div>
                <p className="confirmation-kicker">Solicitud confirmada</p>
                <h2>Confirmaste tu solicitud</h2>
                <p className="confirmation-copy">
                  La solicitud quedó guardada en el historial del servidor. El equipo de tu empresa
                  deberá continuar con la revisión y confirmarte las condiciones finales.
                </p>
                <div className="loan-summary confirmation-summary">
                  <div><span>Monto solicitado</span><strong>{formatter.format(loanAmount)}</strong></div>
                  <div><span>Plazo</span><strong>{installmentCount} {installmentCount === 1 ? 'mes' : 'meses'}</strong></div>
                  <div><span>Cuota mensual estimada</span><strong>{formatter.format(monthlyPayment)}</strong></div>
                  <div><span>Total estimado</span><strong>{formatter.format(totalToPay)}</strong></div>
                </div>
                <button type="button" className="login-button confirmation-finish" onClick={handleBack}>
                  Finalizar
                </button>
              </section>
            ) : reviewing ? (
              <section className="loan-review" aria-labelledby="loan-review-title">
                <p className="review-kicker">Revisa antes de confirmar</p>
                <h2 id="loan-review-title">Resumen de tu préstamo</h2>
                <p className="review-intro">Confirma que el monto y el plazo sean correctos.</p>
                <div className="loan-summary">
                  <div><span>Monto solicitado</span><strong>{formatter.format(loanAmount)}</strong></div>
                  <div><span>Plazo elegido</span><strong>{installmentCount} {installmentCount === 1 ? 'mes' : 'meses'}</strong></div>
                  <div><span>Tasa mensual</span><strong>2%</strong></div>
                  <div className="installment-highlight"><span>Cuota mensual estimada</span><strong>{formatter.format(monthlyPayment)}</strong></div>
                  <div><span>Intereses estimados</span><strong>{formatter.format(totalInterest)}</strong></div>
                  <div className="summary-total"><span>Total estimado a pagar</span><strong>{formatter.format(totalToPay)}</strong></div>
                </div>
                <p className="calculation-note">
                  Cálculo estimado con cuota fija y tasa efectiva mensual del 2%. El valor definitivo
                  puede variar según las condiciones aprobadas por tu empresa.
                </p>
                {error && <p className="error-message">{error}</p>}
                <div className="button-row">
                  <button type="button" className="secondary-button" onClick={() => setReviewing(false)}>
                    Editar solicitud
                  </button>
                  <button type="button" className="login-button" onClick={handleConfirmLoan}>
                    Confirmar solicitud
                  </button>
                </div>
              </section>
            ) : (
              <form onSubmit={handleFormSubmit} className="amount-form">
                <div className="input-group">
                  <label htmlFor="monto">Cantidad</label>
                  <input
                    id="monto"
                    type="number"
                    min="0"
                    max={MAX_COP}
                    step="1000"
                    value={valor}
                    onChange={handleValorChange}
                    required
                  />
                  <small className="input-hint">Máximo permitido: $2.000.000 COP</small>
                </div>

                <div className="input-group">
                  <label htmlFor="cuotas">Número de cuotas</label>
                  <select
                    id="cuotas"
                    value={cuotas}
                    onChange={(event) => {
                      setCuotas(event.target.value);
                      setReviewing(false);
                    }}
                  >
                    {Array.from({ length: MAX_INSTALLMENTS }, (_, index) => index + 1).map((months) => (
                      <option key={months} value={months}>
                        {months} {months === 1 ? 'mes' : 'meses'}
                      </option>
                    ))}
                  </select>
                  <small className="input-hint">Plazo máximo: {MAX_INSTALLMENTS} meses · Interés mensual: 2%</small>
                </div>

                {loanAmount > 0 && loanAmount <= MAX_COP && (
                  <div className="installment-preview" aria-live="polite">
                    <span>Cuota mensual estimada</span>
                    <strong>{formatter.format(monthlyPayment)}</strong>
                    <small>{installmentCount} {installmentCount === 1 ? 'cuota' : 'cuotas'} · Total estimado {formatter.format(totalToPay)}</small>
                  </div>
                )}

                <label className="terms-row">
                  <input
                    type="checkbox"
                    checked={aceptaTerminos}
                    onChange={(event) => setAceptaTerminos(event.target.checked)}
                  />
                  <span>Acepto los términos y condiciones</span>
                </label>

                {error && <p className="error-message">{error}</p>}

                <div className="button-row">
                  <button type="button" className="secondary-button" onClick={handleBack}>
                    Volver
                  </button>
                  <button
                    type="submit"
                    className="login-button"
                    disabled={!aceptaTerminos}
                  >
                    Revisar solicitud
                  </button>
                </div>
              </form>
            )}
          </div>
        </main>

        <footer className="footer">
          <p>© 2026 Zona Cash. Información de demostración sujeta a cambios.</p>
        </footer>
      </div>
    );
  }

  return (
    <div className="app">
      <header className="navbar main-navbar">
        <button
          type="button"
          className="menu-toggle"
          aria-label={menuOpen ? 'Cerrar menú' : 'Abrir menú'}
          aria-expanded={menuOpen}
          aria-controls="side-menu"
          onClick={() => setMenuOpen((isOpen) => !isOpen)}
        >
          <span />
          <span />
          <span />
        </button>

        <div className="logo">
          <img src="/ChatGPT Image 13 ago 2026, 23_40_33.png" alt="Logo del proyecto" className="logo-image" />
        </div>

        {empleadoData && (
          <div className="session-controls">
            <span className="session-greeting">Hola, {empleadoData.nombre}</span>
            <button type="button" onClick={handleLogout}>Cerrar sesión</button>
          </div>
        )}
        {!empleadoData && <div className="navbar-end-spacer" aria-hidden="true" />}
      </header>

      {menuOpen && (
        <>
          <button
            type="button"
            className="menu-backdrop"
            aria-label="Cerrar menú"
            onClick={() => setMenuOpen(false)}
          />
          <aside className="side-menu" id="side-menu" aria-label="Navegación principal">
            <div className="side-menu-header">
              <span>Explorar</span>
              <button
                type="button"
                className="menu-close"
                aria-label="Cerrar menú"
                onClick={() => setMenuOpen(false)}
              >
                ×
              </button>
            </div>
            <nav className="side-menu-nav">
              {menuPages.filter((page) => page.id !== 'historial' || empleadoData).map((page) => (
                <button
                  type="button"
                  key={page.id}
                  className={activePage === page.id ? 'side-menu-link active' : 'side-menu-link'}
                  aria-current={activePage === page.id ? 'page' : undefined}
                  onClick={() => selectPage(page.id)}
                >
                  {page.label}
                  <span aria-hidden="true">›</span>
                </button>
              ))}
            </nav>
          </aside>
        </>
      )}

      {activePage === 'inicio' ? (
        <main className="company-page home-page">
          <section className="company-hero home-hero">
            <div className="company-hero-copy">
              <p className="eyebrow">Bienestar financiero y hogar</p>
              <h1>{empleadoData ? `Hola, ${empleadoData.nombre}` : 'Tus herramientas financieras, en un solo lugar.'}</h1>
              <p className="company-lead">
                Zona Cash reúne solicitudes de préstamo, un mercado de productos para el hogar y el historial de tus solicitudes.
              </p>
              <div className="home-hero-actions">
                <button
                  type="button"
                  className="company-cta"
                  onClick={() => empleadoData ? setShowFormPage(true) : selectPage('prestamos')}
                >
                  {empleadoData ? 'Solicitar préstamo' : 'Conocer préstamos'} <span aria-hidden="true">→</span>
                </button>
                <button type="button" className="secondary-button" onClick={() => selectPage('mercado')}>
                  Explorar mercado
                </button>
              </div>
            </div>
            <div className="hero-visual" aria-hidden="true">
              <span className="hero-visual-kicker">ZONA CASH</span>
              <span className="hero-visual-mark">Z</span>
              <span className="hero-visual-caption">Claridad para avanzar.</span>
            </div>
          </section>

          <section className="home-tools" aria-labelledby="home-tools-title">
            <header className="home-section-heading">
              <p className="eyebrow">Explora la aplicación</p>
              <h2 id="home-tools-title">Herramientas para ti</h2>
              <p>Accede directamente a cada función de Zona Cash.</p>
            </header>
            <div className="home-tool-grid">
              <article className="home-tool-card">
                <span className="home-tool-number">01</span>
                <h3>Préstamos</h3>
                <p>Solicita hasta $2.000.000 COP, elige el plazo y revisa una estimación de tus cuotas.</p>
                <button type="button" className="home-tool-link" onClick={() => selectPage('prestamos')}>
                  Ver sección de préstamos <span aria-hidden="true">→</span>
                </button>
              </article>
              <article className="home-tool-card">
                <span className="home-tool-number">02</span>
                <h3>Mercado del hogar</h3>
                <p>Busca electrodomésticos, explora categorías y consulta las condiciones estimadas.</p>
                <button type="button" className="home-tool-link" onClick={() => selectPage('mercado')}>
                  Explorar mercado <span aria-hidden="true">→</span>
                </button>
              </article>
              <article className="home-tool-card">
                <span className="home-tool-number">03</span>
                <h3>Historial de solicitudes</h3>
                <p>Consulta tus solicitudes de préstamo y de productos del mercado.</p>
                <button
                  type="button"
                  className="home-tool-link"
                  onClick={() => selectPage(empleadoData ? 'historial' : 'prestamos')}
                >
                  {empleadoData ? 'Ver mi historial' : 'Validar identidad'} <span aria-hidden="true">→</span>
                </button>
              </article>
            </div>
          </section>
          <aside className="notice-band home-notice">
            Las solicitudes están sujetas a validación y revisión de las condiciones vigentes de tu empresa.
          </aside>
        </main>
      ) : activePage === 'prestamos' ? (
        <main className="company-page loans-page">
          <section className="inner-page-hero">
            <p className="eyebrow">Préstamos</p>
            <h1>Una solicitud clara, paso a paso.</h1>
            <p className="company-lead">
              Solicita hasta $2.000.000 COP, selecciona un plazo de hasta seis meses y revisa la estimación antes de confirmar.
            </p>
          </section>

          {empleadoData ? (
            <section className="loan-entry-card">
              <div>
                <p className="eyebrow">Validación completada</p>
                <h2>Hola, {empleadoData.nombre}</h2>
                <p>Ya puedes iniciar una solicitud de préstamo. La confirmación no representa aprobación automática.</p>
              </div>
              <button type="button" className="login-button" onClick={() => setShowFormPage(true)}>
                Iniciar solicitud
              </button>
            </section>
          ) : (
            <section className="loan-start-layout">
              <div className="loan-steps-card">
                <p className="eyebrow">¿Cómo funciona?</p>
                <h2>Tu solicitud en tres pasos</h2>
                <ol>
                  <li>Valida tu identidad con tu cédula y fecha de expedición.</li>
                  <li>Indica el monto y el plazo que deseas solicitar.</li>
                  <li>Revisa la estimación y confirma para guardar tu solicitud.</li>
                </ol>
                <p>La aprobación y las condiciones finales deben ser confirmadas por tu empresa.</p>
              </div>
              <div className="login-card loan-login-card">
                <div className="login-header">
                  <h2>Valida tu identidad</h2>
                  <p>Ingresa los datos registrados por tu empresa.</p>
                </div>
                {loginNotice && <p className="auth-notice" role="status">{loginNotice}</p>}
                <form onSubmit={handleLoginSubmit}>
                  <div className="input-group">
                    <label htmlFor="cedula">Cédula</label>
                    <input
                      type="text"
                      id="cedula"
                      value={cedula}
                      onChange={(event) => {
                        setCedula(event.target.value);
                        if (error) setError('');
                      }}
                      placeholder="Ingresa tu cédula"
                      required
                    />
                  </div>
                  <div className="input-group">
                    <label htmlFor="fecha-expedicion">Fecha de expedición de la cédula</label>
                    <input
                      type="date"
                      id="fecha-expedicion"
                      value={fechaExpedicion}
                      onChange={(event) => {
                        setFechaExpedicion(event.target.value);
                        if (error) setError('');
                      }}
                      max={getTodayISODate()}
                      required
                    />
                  </div>
                  {error && <p className="error-message" role="alert">{error}</p>}
                  <button type="submit" className="login-button" disabled={loading}>
                    {loading ? 'VALIDANDO...' : 'VALIDAR Y CONTINUAR'}
                  </button>
                </form>
              </div>
            </section>
          )}
        </main>
      ) : activePage === 'historial' ? (
        <main className="company-page request-history-page">
          <section className="inner-page-hero">
            <p className="eyebrow">Tus solicitudes</p>
            <h1>Historial de solicitudes</h1>
            <p className="company-lead">
              Consulta las solicitudes de préstamo y del mercado del hogar que registraste.
            </p>
          </section>

          {!empleadoData ? (
            <section className="request-history-empty">
              <h2>Valida tu identidad para continuar</h2>
              <p>El historial está asociado a tu cédula. Ingresa para consultar tus solicitudes.</p>
              <button type="button" className="login-button" onClick={() => selectPage('prestamos')}>
                Validar identidad
              </button>
            </section>
          ) : requestHistoryError ? (
            <p className="error-message request-history-error" role="alert">{requestHistoryError}</p>
          ) : requestHistory.length === 0 ? (
            <section className="request-history-empty">
              <h2>Aún no tienes solicitudes</h2>
              <p>Cuando confirmes un préstamo o una solicitud de producto, aparecerá aquí.</p>
              <div className="member-actions">
                <button type="button" className="company-cta" onClick={() => setShowFormPage(true)}>
                  Solicitar préstamo <span aria-hidden="true">→</span>
                </button>
                <button type="button" className="secondary-button" onClick={() => selectPage('mercado')}>
                  Explorar mercado
                </button>
              </div>
            </section>
          ) : (
            <section className="request-history-list" aria-label="Solicitudes registradas">
              {requestHistory.map((request) => (
                <article className="request-history-card" key={request.id}>
                  <header className="request-history-card-header">
                    <div>
                      <p className="eyebrow">{request.type}</p>
                      <h2>{request.productName || 'Solicitud de préstamo'}</h2>
                    </div>
                    <span className="request-history-status">{request.status}</span>
                  </header>
                  <p className="request-history-date">
                    {new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(request.createdAt))}
                  </p>
                  <div className="request-history-details">
                    <div><span>{request.type === 'Préstamo' ? 'Monto solicitado' : 'Precio'}</span><strong>{formatter.format(request.amount)}</strong></div>
                    <div><span>Plazo</span><strong>{request.installments} {request.installments === 1 ? 'mes' : 'meses'}</strong></div>
                    <div><span>Cuota mensual estimada</span><strong>{formatter.format(request.monthlyPayment)}</strong></div>
                    <div><span>Total estimado</span><strong>{formatter.format(request.total)}</strong></div>
                  </div>
                </article>
              ))}
            </section>
          )}
          <p className="request-history-storage-note">
            Este historial se guarda en la base de datos del servidor.
          </p>
        </main>
      ) : activePage === 'mercado' ? (
        <main className="company-page market-page">
          <section className="inner-page-hero market-hero">
            <p className="eyebrow">Mercado del hogar</p>
            <h1>Encuentra lo que necesitas para tu casa.</h1>
            <p className="company-lead">
              Explora el catálogo. Para iniciar una compra individual en cuotas, valida tu cédula y revisa sus condiciones.
            </p>
          </section>

          {adminPanelOpen ? (
            <section className="market-admin-panel" aria-labelledby="market-admin-title">
              <header className="market-admin-header">
                <div>
                  <p className="eyebrow">Administración del mercado</p>
                  <h2 id="market-admin-title">Gestionar productos</h2>
                </div>
                {adminToken && (
                  <button type="button" className="secondary-button" onClick={handleAdminLogout}>
                    Cerrar sesión
                  </button>
                )}
              </header>

              {!adminToken ? (
                <form className="admin-login-form" onSubmit={handleAdminLogin}>
                  <p>Inicia sesión con las credenciales configuradas en el backend.</p>
                  <div className="input-group">
                    <label htmlFor="admin-username">Usuario</label>
                    <input
                      id="admin-username"
                      autoComplete="username"
                      value={adminUsername}
                      onChange={(event) => setAdminUsername(event.target.value)}
                      required
                    />
                  </div>
                  <div className="input-group">
                    <label htmlFor="admin-password">Contraseña</label>
                    <input
                      id="admin-password"
                      type="password"
                      autoComplete="current-password"
                      value={adminPassword}
                      onChange={(event) => setAdminPassword(event.target.value)}
                      required
                    />
                  </div>
                  {adminError && <p className="error-message" role="alert">{adminError}</p>}
                  <button type="submit" className="login-button" disabled={adminLoading}>
                    {adminLoading ? 'Ingresando...' : 'Ingresar'}
                  </button>
                </form>
              ) : (
                <>
                  <p className="admin-storage-note">
                    Los cambios se guardan en MySQL y se reflejan en el catálogo.
                  </p>
                  {adminError && <p className="error-message" role="alert">{adminError}</p>}
                  {adminSuccess && <p className="admin-success-message" role="status">{adminSuccess}</p>}
                  {productsLoading && <p className="market-products-message" role="status">Sincronizando catálogo...</p>}
                  {productsError && (
                    <div className="market-products-message" role="alert">
                      <p>{productsError}</p>
                      <button type="button" className="secondary-button" onClick={refreshMarketProducts}>Reintentar</button>
                    </div>
                  )}
                  <div className="market-admin-grid">
                    <form className="admin-product-form" onSubmit={handleAdminProductSubmit}>
                      <h3>{editingProductId ? 'Modificar producto' : 'Agregar producto'}</h3>
                      <div className="input-group">
                        <label htmlFor="product-name">Nombre</label>
                        <input id="product-name" name="name" value={productForm.name} onChange={handleProductFormChange} maxLength="100" required />
                      </div>
                      <div className="input-group">
                        <label htmlFor="product-category">Categoría</label>
                        <select
                          id="product-category"
                          value={isCustomCategory ? '__new_category__' : productForm.category}
                          onChange={handleCategorySelectChange}
                          required
                        >
                          <option value="" disabled>Selecciona una categoría</option>
                          {marketCategories.map((category) => (
                            <option key={category} value={category}>{category}</option>
                          ))}
                          <option value="__new_category__">Crear nueva categoría...</option>
                        </select>
                        {isCustomCategory && (
                          <input
                            id="product-category-new"
                            name="category"
                            value={productForm.category}
                            onChange={handleProductFormChange}
                            maxLength="50"
                            placeholder="Nombre de la nueva categoría"
                            aria-label="Nombre de la nueva categoría"
                            required
                          />
                        )}
                      </div>
                      <div className="input-group">
                        <label htmlFor="product-price">Precio en COP</label>
                        <input id="product-price" name="price" type="number" min="1" step="1" value={productForm.price} onChange={handleProductFormChange} required />
                      </div>
                      <div className="input-group">
                        <label htmlFor="product-description">Descripción</label>
                        <textarea id="product-description" name="description" value={productForm.description} onChange={handleProductFormChange} maxLength="500" rows="3" required />
                      </div>
                      <div className="input-group">
                        <label htmlFor="product-details">Detalles (uno por línea)</label>
                        <textarea id="product-details" name="details" value={productForm.details} onChange={handleProductFormChange} rows="4" placeholder="Capacidad: 18 kg&#10;8 ciclos de lavado" />
                      </div>
                      <div className="input-group">
                        <label htmlFor="product-image">Foto del producto</label>
                        <input
                          id="product-image"
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          onChange={handleProductImageChange}
                        />
                        <small className="input-hint">JPG, PNG o WebP · máximo 5 MB</small>
                      </div>
                      {(productImageData || existingProductImage) && (
                        <img
                          className="admin-image-preview"
                          src={productImageData || `${API_URL}${existingProductImage}`}
                          alt="Vista previa del producto"
                        />
                      )}
                      <div className="button-row">
                        <button type="submit" className="login-button" disabled={adminLoading}>
                          {adminLoading ? 'Guardando...' : editingProductId ? 'Guardar cambios' : 'Agregar producto'}
                        </button>
                        {editingProductId && (
                          <button type="button" className="secondary-button" onClick={resetProductForm}>
                            Cancelar edición
                          </button>
                        )}
                      </div>
                    </form>

                    <section className="admin-product-list" aria-labelledby="admin-product-list-title">
                      <h3 id="admin-product-list-title">Productos en el mercado</h3>
                      {marketProducts.length === 0 ? (
                        <p>No hay productos en el catálogo.</p>
                      ) : marketProducts.map((product) => (
                        <article className="admin-product-row" key={product.id}>
                          <div>
                            <strong>{product.name}</strong>
                            <span>{product.category} · {formatter.format(product.price)}</span>
                          </div>
                          <div className="admin-product-actions">
                            <button type="button" className="secondary-button" onClick={() => handleEditProduct(product)}>
                              Modificar
                            </button>
                            <button type="button" className="admin-delete-button" onClick={() => handleDeleteProduct(product)} disabled={adminLoading}>
                              Eliminar
                            </button>
                          </div>
                        </article>
                      ))}
                    </section>
                  </div>
                </>
              )}
            </section>
          ) : purchaseProduct ? (
            <div className="market-purchase-layout">
              <section className="market-purchase-card">
                {purchaseSubmitted ? (
                  <section className="loan-confirmed" aria-live="polite">
                    <div className="confirmation-mark" aria-hidden="true">✓</div>
                    <p className="confirmation-kicker">Solicitud confirmada</p>
                    <h2>Compra enviada para revisión</h2>
                    <p className="confirmation-copy">
                      La solicitud quedó guardada en el historial del servidor. No se procesó ningún pago ni se registró un pedido real.
                    </p>
                    <div className="loan-summary confirmation-summary">
                      <div><span>Producto</span><strong>{purchaseProduct.name}</strong></div>
                      <div><span>Precio demostrativo</span><strong>{formatter.format(purchaseProduct.price)}</strong></div>
                      <div><span>Plazo</span><strong>{purchaseInstallmentCount} {purchaseInstallmentCount === 1 ? 'mes' : 'meses'}</strong></div>
                      <div><span>Cuota mensual estimada</span><strong>{formatter.format(purchaseMonthlyPayment)}</strong></div>
                      <div><span>Total estimado</span><strong>{formatter.format(purchaseTotal)}</strong></div>
                    </div>
                    <button type="button" className="login-button confirmation-finish" onClick={cancelPurchase}>
                      Volver al mercado
                    </button>
                  </section>
                ) : purchaseReviewing ? (
                  <section className="loan-review" aria-labelledby="purchase-review-title">
                    <p className="review-kicker">Revisa antes de confirmar</p>
                    <h2 id="purchase-review-title">Resumen de tu compra</h2>
                    <p className="review-intro">La operación incluye un solo producto.</p>
                    <div className="loan-summary">
                      <div><span>Producto</span><strong>{purchaseProduct.name}</strong></div>
                      <div><span>Precio</span><strong>{formatter.format(purchaseProduct.price)}</strong></div>
                      <div><span>Plazo elegido</span><strong>{purchaseInstallmentCount} {purchaseInstallmentCount === 1 ? 'mes' : 'meses'}</strong></div>
                      <div><span>Tasa mensual</span><strong>2%</strong></div>
                      <div className="installment-highlight"><span>Cuota mensual estimada</span><strong>{formatter.format(purchaseMonthlyPayment)}</strong></div>
                      <div><span>Intereses estimados</span><strong>{formatter.format(purchaseInterest)}</strong></div>
                      <div className="summary-total"><span>Total estimado a pagar</span><strong>{formatter.format(purchaseTotal)}</strong></div>
                    </div>
                    <p className="calculation-note">
                      Estimación con cuota fija y tasa efectiva mensual del 2%. El valor final y la aprobación deben confirmarse con tu empresa.
                    </p>
                    {purchaseError && <p className="error-message" role="alert">{purchaseError}</p>}
                    <div className="button-row">
                      <button type="button" className="secondary-button" onClick={() => setPurchaseReviewing(false)}>
                        Editar compra
                      </button>
                      <button type="button" className="login-button" onClick={handleConfirmPurchase}>
                        Confirmar solicitud
                      </button>
                    </div>
                  </section>
                ) : (
                  <form className="amount-form" onSubmit={handlePurchaseSubmit}>
                    <div className="page-header">
                      <p className="eyebrow">Compra individual</p>
                      <h2>{purchaseProduct.name}</h2>
                      <p>{purchaseProduct.description}</p>
                    </div>
                    <div className="purchase-product-price">
                      <span>Precio demostrativo</span>
                      <strong>{formatter.format(purchaseProduct.price)}</strong>
                    </div>
                    <div className="input-group">
                      <label htmlFor="purchase-installments">Número de cuotas</label>
                      <select
                        id="purchase-installments"
                        value={purchaseInstallments}
                        onChange={(event) => {
                          setPurchaseInstallments(event.target.value);
                          setPurchaseReviewing(false);
                        }}
                      >
                        {Array.from({ length: MAX_INSTALLMENTS }, (_, index) => index + 1).map((months) => (
                          <option key={months} value={months}>
                            {months} {months === 1 ? 'mes' : 'meses'}
                          </option>
                        ))}
                      </select>
                      <small className="input-hint">Plazo máximo: {MAX_INSTALLMENTS} meses · Interés mensual: 2%</small>
                    </div>
                    <div className="installment-preview" aria-live="polite">
                      <span>Cuota mensual estimada</span>
                      <strong>{formatter.format(purchaseMonthlyPayment)}</strong>
                      <small>{purchaseInstallmentCount} {purchaseInstallmentCount === 1 ? 'cuota' : 'cuotas'} · Total estimado {formatter.format(purchaseTotal)}</small>
                    </div>
                    <label className="terms-row">
                      <input
                        type="checkbox"
                        checked={purchaseTermsAccepted}
                        onChange={(event) => {
                          setPurchaseTermsAccepted(event.target.checked);
                          setPurchaseError('');
                        }}
                      />
                      <span>Acepto las condiciones de esta solicitud</span>
                    </label>
                    {purchaseError && <p className="error-message">{purchaseError}</p>}
                    <div className="button-row">
                      <button type="button" className="secondary-button" onClick={cancelPurchase}>
                        Volver al mercado
                      </button>
                      <button type="submit" className="login-button" disabled={!purchaseTermsAccepted}>
                        Revisar compra
                      </button>
                    </div>
                    <p className="purchase-demo-note">Precios y cuotas demostrativos. Esta interfaz no procesa compras ni pagos reales.</p>
                  </form>
                )}
              </section>
            </div>
          ) : (
            <>
              {empleadoData && (
                <p className="market-session-note" role="status">
                  Sesión iniciada como {empleadoData.nombre}. Puedes seleccionar un producto para iniciar una compra individual.
                </p>
              )}
              {productsLoading ? (
                <p className="market-products-message" role="status">Cargando productos...</p>
              ) : productsError ? (
                <div className="market-products-message" role="alert">
                  <p>{productsError}</p>
                  <button type="button" className="secondary-button" onClick={refreshMarketProducts}>Reintentar</button>
                </div>
              ) : (
                <>
                  <section className="market-catalog-tools" aria-label="Buscar y filtrar productos">
                    <label className="market-search-field" htmlFor="market-search">
                      <span>Buscar productos</span>
                      <input
                        id="market-search"
                        type="search"
                        value={marketSearch}
                        onChange={(event) => setMarketSearch(event.target.value)}
                        placeholder="Nombre, categoría o descripción"
                      />
                    </label>
                    <div className="market-category-filters" aria-label="Filtrar por categoría">
                      <button
                        type="button"
                        className={selectedMarketCategory === 'Todas' ? 'category-filter active' : 'category-filter'}
                        aria-pressed={selectedMarketCategory === 'Todas'}
                        onClick={() => setSelectedMarketCategory('Todas')}
                      >
                        Todas <span>{marketProducts.length}</span>
                      </button>
                      {marketCategories.map((category) => (
                        <button
                          type="button"
                          key={category}
                          className={selectedMarketCategory === category ? 'category-filter active' : 'category-filter'}
                          aria-pressed={selectedMarketCategory === category}
                          onClick={() => setSelectedMarketCategory(category)}
                        >
                          {category}
                          <span>{marketProducts.filter((product) => product.category === category).length}</span>
                        </button>
                      ))}
                    </div>
                  </section>
                  <p className="market-results-count" role="status">
                    {filteredMarketProducts.length} {filteredMarketProducts.length === 1 ? 'producto encontrado' : 'productos encontrados'}
                  </p>
                  {filteredMarketProducts.length === 0 ? (
                    <p className="market-no-results">No hay productos que coincidan con la búsqueda y categoría seleccionadas.</p>
                  ) : (
                    <section className="product-grid market-product-grid" aria-label="Catálogo de electrodomésticos">
                      {filteredMarketProducts.map((product) => (
                        <article className="product-card" key={product.id}>
                          {product.image ? (
                            <img className="product-image" src={`${API_URL}${product.image}`} alt={product.name} loading="lazy" />
                          ) : (
                            <div className="product-placeholder" aria-label="Imagen próximamente">
                              <span>Imagen próximamente</span>
                            </div>
                          )}
                          <div className="product-card-content">
                            <span className="product-category">{product.category}</span>
                            <h2>{product.name}</h2>
                            <p className="product-description">{product.description}</p>
                            <ul className="product-details">
                              {product.details.map((detail) => <li key={detail}>{detail}</li>)}
                            </ul>
                            <p className="product-price">{formatter.format(product.price)}</p>
                            <p className="product-price-note">Precio de demostración</p>
                            <button type="button" className="product-add-button" onClick={() => startPurchase(product.id)}>
                              Solicitar este producto
                            </button>
                          </div>
                        </article>
                      ))}
                    </section>
                  )}
                </>
              )}
              <p className="market-demo-note">Para iniciar una compra debes validar tu cédula y cumplir las condiciones vigentes del préstamo. El catálogo no procesa pagos.</p>
            </>
          )}
          <div className="market-admin-access">
            <p>Solo personal autorizado puede acceder al perfil de administrador.</p>
            <button
              type="button"
              className="market-admin-button"
              onClick={adminPanelOpen ? () => setAdminPanelOpen(false) : openAdminPanel}
              aria-expanded={adminPanelOpen}
              aria-controls="market-admin-title"
            >
              {adminPanelOpen ? 'Volver al mercado' : 'Perfil de administrador'}
            </button>
          </div>
        </main>
      ) : null}

      <footer className="footer">
        <p>© 2026 Zona Cash. Información de demostración sujeta a cambios.</p>
      </footer>
    </div>
  );
}

export default App;