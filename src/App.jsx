import { useState, useEffect } from 'react';
import './App.css';
import { initialToolsData } from './data/toolsData';

const ITEMS_PER_PAGE = 10;
const TOOLS_STORAGE_KEY = 'admin_tools_data';
const SAVED_PARTS_STORAGE_KEY = 'admin_saved_parts';

const TOOL_TYPES = [
  'CARBIDE DRILL',
  'END MILL',
  'TAP',
  'BALL NOSE',
  'REAMER',
  'CHEMFER TOOL',
  'TAPPER BALL NOSE',
  'T SLOT CUTTER',
  'Sheet1',
  'INSERT',
];

function loadFromStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function Pagination({ currentPage, totalItems, itemsPerPage, onPageChange }) {
  const totalPages = Math.max(1, Math.ceil(totalItems / itemsPerPage));
  const safePage = Math.min(currentPage, totalPages);
  const startItem = totalItems === 0 ? 0 : (safePage - 1) * itemsPerPage + 1;
  const endItem = Math.min(safePage * itemsPerPage, totalItems);

  if (totalItems === 0) return null;

  return (
    <div className="pagination">
      <span className="pagination-info">
        Showing {startItem}–{endItem} of {totalItems} entries
      </span>
      <div className="pagination-buttons">
        <button
          type="button"
          className="page-btn"
          disabled={safePage === 1}
          onClick={() => onPageChange(safePage - 1)}
        >
          Prev
        </button>
        {Array.from({ length: totalPages }, (_, index) => index + 1).map((page) => (
          <button
            key={page}
            type="button"
            className={`page-btn ${safePage === page ? 'active' : ''}`}
            onClick={() => onPageChange(page)}
          >
            {page}
          </button>
        ))}
        <button
          type="button"
          className="page-btn"
          disabled={safePage === totalPages}
          onClick={() => onPageChange(safePage + 1)}
        >
          Next
        </button>
      </div>
    </div>
  );
}

function App() {
  const [activeMenu, setActiveMenu] = useState('tool-details');
  const [tools, setTools] = useState(() =>
    loadFromStorage(TOOLS_STORAGE_KEY, initialToolsData)
  );
  const [savedParts, setSavedParts] = useState(() =>
    loadFromStorage(SAVED_PARTS_STORAGE_KEY, [])
  );
  const [toolSearch, setToolSearch] = useState('');
  const [partSearch, setPartSearch] = useState('');
  const [toolPage, setToolPage] = useState(1);
  const [copiedId, setCopiedId] = useState(null);
  const [editingToolId, setEditingToolId] = useState(null);
  const [editToolData, setEditToolData] = useState(null);
  const [drawingDialog, setDrawingDialog] = useState(null);
  const [deleteConfirmTool, setDeleteConfirmTool] = useState(null);

  useEffect(() => {
    localStorage.setItem(TOOLS_STORAGE_KEY, JSON.stringify(tools));
  }, [tools]);

  useEffect(() => {
    localStorage.setItem(SAVED_PARTS_STORAGE_KEY, JSON.stringify(savedParts));
  }, [savedParts]);

function getToolDrawings(tool) {
  if (Array.isArray(tool.drawings)) return tool.drawings;
  if (tool.drawing) return [tool.drawing];
  return [];
}

  const [newTool, setNewTool] = useState({
    toolType: 'CARBIDE DRILL',
    toolDia: '',
    fluteLength: '',
    shankDia: '',
    oal: '',
    quantity: '',
    drawings: [],
  });
function isSameTool(a, b) {
  return (
    (a.toolType || '').trim().toLowerCase() === (b.toolType || '').trim().toLowerCase() &&
    (a.toolDia || '').trim() === (b.toolDia || '').trim() &&
    (a.fluteLength || '').trim() === (b.fluteLength || '').trim() &&
    (a.shankDia || '').trim() === (b.shankDia || '').trim() &&
    (a.oal || '').trim() === (b.oal || '').trim()
  );
}

  const [drawingInput, setDrawingInput] = useState('');
  const [editDrawingInput, setEditDrawingInput] = useState('');
  const [duplicateError, setDuplicateError] = useState('');

  const handleAddDrawingToNewTool = () => {
    const trimmed = drawingInput.trim();
    if (!trimmed) return;
    setNewTool((prev) => ({
      ...prev,
      drawings: prev.drawings.includes(trimmed)
        ? prev.drawings
        : [...prev.drawings, trimmed],
    }));
    setDrawingInput('');
  };

  const handleRemoveDrawingFromNewTool = (drawingToRemove) => {
    setNewTool((prev) => ({
      ...prev,
      drawings: prev.drawings.filter((d) => d !== drawingToRemove),
    }));
  };

  const handleAddTool = (e) => {
    e.preventDefault();
    if (!newTool.toolType || !newTool.toolDia) return;

    const alreadyExists = tools.some((item) => isSameTool(item, newTool));
    if (alreadyExists) {
      setDuplicateError('Already exists! This tool is already in the list.');
      return;
    }

    setDuplicateError('');

    const pendingDrawing = drawingInput.trim();
    const finalDrawings =
      pendingDrawing && !newTool.drawings.includes(pendingDrawing)
        ? [...newTool.drawings, pendingDrawing]
        : newTool.drawings;

    const initialStock = newTool.quantity !== '' ? newTool.quantity : '1';
    setTools((prev) => [
      ...prev,
      {
        id: Date.now(),
        srNo: String(prev.length + 1),
        ...newTool,
        drawings: finalDrawings,
        quantity: initialStock,
        stock: initialStock,
      },
    ]);

    setNewTool({
      toolType: 'CARBIDE DRILL',
      toolDia: '',
      fluteLength: '',
      shankDia: '',
      oal: '',
      quantity: '',
      drawings: [],
    });
    setDrawingInput('');
  };

  const handleSaveTool = (tool) => {
    setTools((prev) => prev.map((item) => (item.id === tool.id ? tool : item)));

    const formattedLabel = `${tool.toolType.toLowerCase()} ${tool.toolDia} * ${tool.fluteLength} * ${tool.shankDia} * ${tool.oal}`;
    const toolDrawings = getToolDrawings(tool);
    setSavedParts((prev) => {
      const exists = prev.some((item) => item.id === tool.id);
      if (exists) {
        return prev.map((item) =>
          item.id === tool.id
            ? { id: tool.id, label: formattedLabel, drawings: toolDrawings }
            : item
        );
      }
      return [...prev, { id: tool.id, label: formattedLabel, drawings: toolDrawings }];
    });
  };

  const handleCopyPart = (item) => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(item.label).catch(() => {});
    }
    setCopiedId(item.id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  const handleStartEdit = (tool) => {
    setEditingToolId(tool.id);
    setEditToolData({ ...tool, drawings: getToolDrawings(tool) });
    setEditDrawingInput('');
  };

  const handleCancelEdit = () => {
    setEditingToolId(null);
    setEditToolData(null);
    setEditDrawingInput('');
  };

  const handleAddDrawingToEditTool = () => {
    const trimmed = editDrawingInput.trim();
    if (!trimmed || !editToolData) return;
    const current = editToolData.drawings || [];
    if (!current.includes(trimmed)) {
      setEditToolData({ ...editToolData, drawings: [...current, trimmed] });
    }
    setEditDrawingInput('');
  };

  const handleRemoveDrawingFromEditTool = (drawingToRemove) => {
    if (!editToolData) return;
    setEditToolData({
      ...editToolData,
      drawings: (editToolData.drawings || []).filter((d) => d !== drawingToRemove),
    });
  };

  const handleUpdateTool = () => {
    if (!editToolData || !editToolData.toolType || !editToolData.toolDia) return;

    const pendingDrawing = editDrawingInput.trim();
    const currentDrawings = editToolData.drawings || [];
    const finalDrawings =
      pendingDrawing && !currentDrawings.includes(pendingDrawing)
        ? [...currentDrawings, pendingDrawing]
        : currentDrawings;

    const syncedQty =
      editToolData.quantity !== undefined && editToolData.quantity !== ''
        ? editToolData.quantity
        : editToolData.stock || '1';
    const updatedTool = {
      ...editToolData,
      drawings: finalDrawings,
      quantity: syncedQty,
      stock: syncedQty,
    };

    setTools((prev) =>
      prev.map((item) => (item.id === updatedTool.id ? updatedTool : item))
    );

    const updatedLabel = `${updatedTool.toolType.toLowerCase()} ${updatedTool.toolDia} * ${updatedTool.fluteLength} * ${updatedTool.shankDia} * ${updatedTool.oal}`;
    setSavedParts((prev) =>
      prev.map((item) =>
        item.id === updatedTool.id
          ? { ...item, label: updatedLabel, drawings: finalDrawings }
          : item
      )
    );

    setEditingToolId(null);
    setEditToolData(null);
    setEditDrawingInput('');
  };

  const handleConfirmDeleteTool = () => {
    if (!deleteConfirmTool) return;
    const id = deleteConfirmTool.id;
    setTools((prev) => prev.filter((item) => item.id !== id));
    setSavedParts((prev) => prev.filter((item) => item.id !== id));
    if (editingToolId === id) {
      setEditingToolId(null);
      setEditToolData(null);
    }
    setDeleteConfirmTool(null);
  };

  const filteredTools = tools.filter((item) => {
    const query = toolSearch.toLowerCase();
    return (
      item.srNo.toLowerCase().includes(query) ||
      item.toolType.toLowerCase().includes(query) ||
      item.toolDia.toLowerCase().includes(query) ||
      item.fluteLength.toLowerCase().includes(query) ||
      item.shankDia.toLowerCase().includes(query) ||
      item.oal.toLowerCase().includes(query) ||
      getToolDrawings(item).some((d) => d.toLowerCase().includes(query))
    );
  });

  const filteredSavedParts = savedParts.filter((item) => {
    const query = partSearch.toLowerCase();
    const matchedTool = tools.find((t) => t.id === item.id);
    const drawings = matchedTool ? getToolDrawings(matchedTool) : item.drawings || [];
    return (
      item.label.toLowerCase().includes(query) ||
      drawings.some((d) => d.toLowerCase().includes(query))
    );
  });

  const toolTotalPages = Math.max(1, Math.ceil(filteredTools.length / ITEMS_PER_PAGE));
  const safeToolPage = Math.min(toolPage, toolTotalPages);
  const paginatedTools = filteredTools.slice(
    (safeToolPage - 1) * ITEMS_PER_PAGE,
    safeToolPage * ITEMS_PER_PAGE
  );

  const menuItems = [
    { id: 'dashboard', label: 'Dashboard', icon: '📊' },
    { id: 'part-master', label: 'Part Master', icon: '📦' },
    { id: 'tool-details', label: 'Tool Details', icon: '🛠️' },
  ];

  const getHeaderInfo = () => {
    if (activeMenu === 'dashboard') {
      return { title: 'Dashboard', subtitle: 'Overview of tools & part master' };
    }
    if (activeMenu === 'tool-details') {
      return { title: 'Tool Details', subtitle: 'Manage carbide drill specifications' };
    }
    return { title: 'Part Master', subtitle: 'Manage parts and materials' };
  };

  const headerInfo = getHeaderInfo();

  return (
    <div className="admin-layout">
      {/* Fixed Left Sidebar */}
      <aside className="sidebar">
        <div className="sidebar-header">
          <div className="brand-logo">AP</div>
          <div className="brand-text">
            <h2>Admin Panel</h2>
            <span>Tool & Part System</span>
          </div>
        </div>

        <ul className="sidebar-menu">
          {menuItems.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                className={`sidebar-item ${activeMenu === item.id ? 'active' : ''}`}
                onClick={() => setActiveMenu(item.id)}
              >
                <span className="sidebar-icon">{item.icon}</span>
                <span>{item.label}</span>
              </button>
            </li>
          ))}
        </ul>

        <div className="sidebar-footer">v1.0 • Master Inventory</div>
      </aside>

      {/* Scrollable Right Content Area */}
      <div className="main-area">
        <header className="topbar">
          <div className="topbar-title">
            <h1>{headerInfo.title}</h1>
            <p>{headerInfo.subtitle}</p>
          </div>
          <div className="admin-badge">
            <div className="admin-avatar">A</div>
            <span>Admin</span>
          </div>
        </header>

        <main className="content">
          {activeMenu === 'dashboard' && (
            <div className="dashboard-bg">
              <div className="stats-grid">
                <div className="stat-card">
                  <p>Total Tools</p>
                  <h2>{tools.length}</h2>
                </div>
                <div className="stat-card green">
                  <p>Total Parts</p>
                  <h2>{savedParts.length}</h2>
                </div>
              </div>

              <div className="card">
                <h2 className="section-title" style={{ marginBottom: '14px' }}>
                  Quick Actions
                </h2>
                <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => setActiveMenu('tool-details')}
                  >
                    Tool Details
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => setActiveMenu('part-master')}
                  >
                    Part Master
                  </button>
                </div>
              </div>
            </div>
          )}

          {activeMenu === 'tool-details' && (
            <div className="card">
              <div className="toolbar">
                <div className="title-group">
                  <h2 className="section-title">TOOL DETAILS TILL 9-12-2026</h2>
                  <span className="count-pill">{filteredTools.length} Tools</span>
                </div>
                <div className="search-box">
                  <span className="search-icon">🔍</span>
                  <input
                    type="text"
                    className="search-input"
                    placeholder="Search tools..."
                    value={toolSearch}
                    onChange={(e) => {
                      setToolSearch(e.target.value);
                      setToolPage(1);
                    }}
                  />
                </div>
              </div>

              <form className="add-form" onSubmit={handleAddTool}>
                <select
                  value={newTool.toolType}
                  onChange={(e) => setNewTool({ ...newTool, toolType: e.target.value })}
                  required
                >
                  {TOOL_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  placeholder="TOOL DIA"
                  value={newTool.toolDia}
                  onChange={(e) => setNewTool({ ...newTool, toolDia: e.target.value })}
                  required
                />
                <input
                  type="text"
                  placeholder="FLUTE LENGTH"
                  value={newTool.fluteLength}
                  onChange={(e) => setNewTool({ ...newTool, fluteLength: e.target.value })}
                />
                <input
                  type="text"
                  placeholder="SHANK DIA"
                  value={newTool.shankDia}
                  onChange={(e) => setNewTool({ ...newTool, shankDia: e.target.value })}
                />
                <input
                  type="text"
                  placeholder="OAL"
                  value={newTool.oal}
                  onChange={(e) => setNewTool({ ...newTool, oal: e.target.value })}
                />
                <div className="drawing-input-group">
                  <input
                    type="text"
                    placeholder="Drawing (e.g. 1500.248.1902.08)"
                    value={drawingInput}
                    onChange={(e) => setDrawingInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddDrawingToNewTool();
                      }
                    }}
                  />
                  <button
                    type="button"
                    className="btn-add-drawing"
                    onClick={handleAddDrawingToNewTool}
                    title="Add Drawing"
                  >
                    +
                  </button>
                </div>
                <input
                  type="number"
                  min="0"
                  placeholder="Quantity"
                  value={newTool.quantity}
                  onChange={(e) => setNewTool({ ...newTool, quantity: e.target.value })}
                />
                <button type="submit" className="btn btn-primary">
                  + Add Tool
                </button>
                {newTool.drawings.length > 0 && (
                  <div className="drawing-tags-bar">
                    {newTool.drawings.map((drawing) => (
                      <span key={drawing} className="drawing-chip">
                        {drawing}
                        <button
                          type="button"
                          className="drawing-remove"
                          onClick={() => handleRemoveDrawingFromNewTool(drawing)}
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </form>

              {duplicateError && (
                <div className="error-banner">
                  <span>⚠️ {duplicateError}</span>
                  <button
                    type="button"
                    className="error-close-btn"
                    onClick={() => setDuplicateError('')}
                  >
                    ×
                  </button>
                </div>
              )}

              <div className="table-wrapper">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>SR NO</th>
                      <th>Tool Type drill</th>
                      <th>TOOL DIA</th>
                      <th>FLUTE LENGTH</th>
                      <th>SHANK DIA</th>
                      <th>OAL</th>
                      <th>Drawing</th>
                      <th>Quantity</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {paginatedTools.length > 0 ? (
                      paginatedTools.map((tool, index) => {
                        const isSaved = savedParts.some((item) => item.id === tool.id);
                        const isEditing = editingToolId === tool.id;
                        return (
                          <tr key={tool.id}>
                            <td>
                              <span className="sr-badge">
                                {(safeToolPage - 1) * ITEMS_PER_PAGE + index + 1}
                              </span>
                            </td>
                            {isEditing ? (
                              <>
                                <td>
                                  <select
                                    className="inline-edit-select"
                                    value={editToolData.toolType}
                                    onChange={(e) =>
                                      setEditToolData({
                                        ...editToolData,
                                        toolType: e.target.value,
                                      })
                                    }
                                  >
                                    {TOOL_TYPES.map((type) => (
                                      <option key={type} value={type}>
                                        {type}
                                      </option>
                                    ))}
                                  </select>
                                </td>
                                <td>
                                  <input
                                    type="text"
                                    className="inline-edit-input"
                                    value={editToolData.toolDia}
                                    onChange={(e) =>
                                      setEditToolData({
                                        ...editToolData,
                                        toolDia: e.target.value,
                                      })
                                    }
                                  />
                                </td>
                                <td>
                                  <input
                                    type="text"
                                    className="inline-edit-input"
                                    value={editToolData.fluteLength}
                                    onChange={(e) =>
                                      setEditToolData({
                                        ...editToolData,
                                        fluteLength: e.target.value,
                                      })
                                    }
                                  />
                                </td>
                                <td>
                                  <input
                                    type="text"
                                    className="inline-edit-input"
                                    value={editToolData.shankDia}
                                    onChange={(e) =>
                                      setEditToolData({
                                        ...editToolData,
                                        shankDia: e.target.value,
                                      })
                                    }
                                  />
                                </td>
                                <td>
                                  <input
                                    type="text"
                                    className="inline-edit-input"
                                    value={editToolData.oal}
                                    onChange={(e) =>
                                      setEditToolData({
                                        ...editToolData,
                                        oal: e.target.value,
                                      })
                                    }
                                  />
                                </td>
                                <td>
                                  <div className="inline-drawing-editor">
                                    <div className="drawing-list">
                                      {(editToolData.drawings || []).map((drawing) => (
                                        <span key={drawing} className="drawing-chip">
                                          {drawing}
                                          <button
                                            type="button"
                                            className="drawing-remove"
                                            onClick={() =>
                                              handleRemoveDrawingFromEditTool(drawing)
                                            }
                                          >
                                            ×
                                          </button>
                                        </span>
                                      ))}
                                    </div>
                                    <div className="inline-drawing-add">
                                      <input
                                        type="text"
                                        className="inline-edit-input drawing-edit-input"
                                        placeholder="Add drawing..."
                                        value={editDrawingInput}
                                        onChange={(e) => setEditDrawingInput(e.target.value)}
                                        onKeyDown={(e) => {
                                          if (e.key === 'Enter') {
                                            e.preventDefault();
                                            handleAddDrawingToEditTool();
                                          }
                                        }}
                                      />
                                      <button
                                        type="button"
                                        className="btn-add-drawing small"
                                        onClick={handleAddDrawingToEditTool}
                                      >
                                        +
                                      </button>
                                    </div>
                                  </div>
                                </td>
                                <td>
                                  <input
                                    type="number"
                                    min="0"
                                    className="inline-edit-input"
                                    value={editToolData.quantity || ''}
                                    onChange={(e) =>
                                      setEditToolData({
                                        ...editToolData,
                                        quantity: e.target.value,
                                      })
                                    }
                                  />
                                </td>
                                <td>
                                  <div className="action-buttons">
                                    <button
                                      type="button"
                                      className="btn btn-save"
                                      onClick={handleUpdateTool}
                                    >
                                      Save
                                    </button>
                                    <button
                                      type="button"
                                      className="btn btn-cancel"
                                      onClick={handleCancelEdit}
                                    >
                                      Cancel
                                    </button>
                                  </div>
                                </td>
                              </>
                            ) : (
                              <>
                                <td>
                                  <span className="type-badge">{tool.toolType}</span>
                                </td>
                                <td className="num-cell">{tool.toolDia}</td>
                                <td className="num-cell">{tool.fluteLength}</td>
                                <td className="num-cell">{tool.shankDia}</td>
                                <td className="num-cell">{tool.oal}</td>
                                <td>
                                  {getToolDrawings(tool).length > 0 ? (
                                    <span className="drawing-count-badge">
                                      {getToolDrawings(tool).length}
                                    </span>
                                  ) : (
                                    <span className="sr-empty">0</span>
                                  )}
                                </td>
                                <td className="num-cell">
                                  {tool.stock && tool.stock !== '0'
                                    ? tool.stock
                                    : tool.quantity || '1'}
                                </td>
                                <td>
                                  <div className="action-buttons">
                                    <button
                                      type="button"
                                      className={`btn btn-save ${isSaved ? 'saved' : ''}`}
                                      onClick={() => handleSaveTool(tool)}
                                    >
                                      {isSaved ? '✓ Saved' : 'Save'}
                                    </button>
                                    <button
                                      type="button"
                                      className="btn btn-update"
                                      onClick={() => handleStartEdit(tool)}
                                    >
                                      Update
                                    </button>
                                    <button
                                      type="button"
                                      className="btn btn-delete"
                                      onClick={() => setDeleteConfirmTool(tool)}
                                    >
                                      Delete
                                    </button>
                                  </div>
                                </td>
                              </>
                            )}
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td colSpan="9" className="empty-row">
                          No tools found.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              <Pagination
                currentPage={safeToolPage}
                totalItems={filteredTools.length}
                itemsPerPage={ITEMS_PER_PAGE}
                onPageChange={setToolPage}
              />
            </div>
          )}

          {activeMenu === 'part-master' && (
            <div className="card part-master-card">
              <div className="toolbar">
                <div className="title-group">
                  <div className="part-header-icon">📦</div>
                  <div>
                    <div className="title-group">
                      <h2 className="section-title">Part master</h2>
                      <span className="count-pill-green">
                        {filteredSavedParts.length} Saved
                      </span>
                    </div>
                    <p className="section-subtitle">
                      Saved tool specifications from Tool Details
                    </p>
                  </div>
                </div>
                <div className="search-box">
                  <span className="search-icon">🔍</span>
                  <input
                    type="text"
                    className="search-input"
                    placeholder="Search parts..."
                    value={partSearch}
                    onChange={(e) => setPartSearch(e.target.value)}
                  />
                </div>
              </div>

              {filteredSavedParts.length > 0 ? (
                <div className="table-wrapper">
                  <table className="data-table part-table">
                    <thead>
                      <tr>
                        <th style={{ width: '90px' }}>SR NO</th>
                        <th>Tool Details</th>
                        <th>Drawing</th>
                        <th style={{ width: '110px' }}>Stock</th>
                        <th style={{ width: '120px' }}>Status</th>
                        <th style={{ width: '120px' }}>Copy</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredSavedParts.map((item, index) => {
                        const matchedTool = tools.find((t) => t.id === item.id);
                        const stockValue =
                          matchedTool?.stock !== undefined && matchedTool?.stock !== '0'
                            ? matchedTool.stock
                            : '1';
                        const itemDrawings = matchedTool
                          ? getToolDrawings(matchedTool)
                          : item.drawings || [];
                        const hiddenCount = itemDrawings.length - 1;
                        return (
                          <tr key={item.id}>
                            <td>
                              <span className="sr-badge">{index + 1}</span>
                            </td>
                            <td className="part-detail-cell">
                              <span className="part-spec-chip">{item.label}</span>
                            </td>
                            <td>
                              {itemDrawings.length > 0 ? (
                                <div className="drawing-list">
                                  <span className="drawing-chip">
                                    {itemDrawings[0]}
                                  </span>
                                  {hiddenCount > 0 && (
                                    <button
                                      type="button"
                                      className="drawing-more-btn"
                                      onClick={() =>
                                        setDrawingDialog({
                                          title: item.label,
                                          drawings: itemDrawings,
                                        })
                                      }
                                    >
                                      +{hiddenCount} more
                                    </button>
                                  )}
                                </div>
                              ) : (
                                <span className="sr-empty">—</span>
                              )}
                            </td>
                            <td>
                              <span className="stock-value">{stockValue}</span>
                            </td>
                            <td>
                              <span className="status-pill-saved">● Saved</span>
                            </td>
                            <td>
                              <button
                                type="button"
                                className={`btn btn-copy ${
                                  copiedId === item.id ? 'copied' : ''
                                }`}
                                onClick={() => handleCopyPart(item)}
                              >
                                {copiedId === item.id ? '✓ Copied' : 'Copy'}
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="empty-state">
                  <div className="empty-state-icon">📦</div>
                  <h3>No saved parts yet</h3>
                  <p>Tool Details me kisi bhi row par Save button click karein.</p>
                </div>
              )}
            </div>
          )}
        </main>
      </div>

      {/* Drawings Dialog Box */}
      {drawingDialog && (
        <div
          className="dialog-overlay"
          onClick={() => setDrawingDialog(null)}
        >
          <div
            className="dialog-box"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="dialog-header">
              <div>
                <h3>All Drawings ({drawingDialog.drawings.length})</h3>
                <p>{drawingDialog.title}</p>
              </div>
              <button
                type="button"
                className="dialog-close-btn"
                onClick={() => setDrawingDialog(null)}
              >
                ×
              </button>
            </div>
            <div className="dialog-body">
              <div className="dialog-drawing-grid">
                {drawingDialog.drawings.map((drawing, idx) => (
                  <div key={drawing} className="dialog-drawing-item">
                    <span className="dialog-index">{idx + 1}.</span>
                    <span className="drawing-chip">{drawing}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="dialog-footer">
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setDrawingDialog(null)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Delete Confirmation Dialog */}
      {deleteConfirmTool && (
        <div
          className="dialog-overlay"
          onClick={() => setDeleteConfirmTool(null)}
        >
          <div
            className="dialog-box"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="dialog-header">
              <div>
                <h3>Confirm Delete</h3>
                <p>Are you sure you want to delete this tool?</p>
              </div>
              <button
                type="button"
                className="dialog-close-btn"
                onClick={() => setDeleteConfirmTool(null)}
              >
                ×
              </button>
            </div>
            <div className="dialog-body">
              <div className="part-spec-chip">
                {deleteConfirmTool.toolType} • {deleteConfirmTool.toolDia} *{' '}
                {deleteConfirmTool.fluteLength} * {deleteConfirmTool.shankDia} *{' '}
                {deleteConfirmTool.oal}
              </div>
            </div>
            <div className="dialog-footer" style={{ gap: '10px' }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setDeleteConfirmTool(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-delete"
                onClick={handleConfirmDeleteTool}
              >
                Yes, Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
