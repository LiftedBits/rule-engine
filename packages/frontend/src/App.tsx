import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Provider } from 'react-redux';
import { store } from './store';

// Placeholder components - will be implemented in later tasks
function RuleListPage() {
  return <div>Rule List Page - Coming Soon</div>;
}

function RuleEditorPage() {
  return <div>Rule Editor Page - Coming Soon</div>;
}

function SchemaListPage() {
  return <div>Schema List Page - Coming Soon</div>;
}

function App() {
  return (
    <Provider store={store}>
      <BrowserRouter>
        <div className="app">
          <Routes>
            <Route path="/" element={<Navigate to="/rules" replace />} />
            <Route path="/rules" element={<RuleListPage />} />
            <Route path="/rules/:id" element={<RuleEditorPage />} />
            <Route path="/rules/new" element={<RuleEditorPage />} />
            <Route path="/schemas" element={<SchemaListPage />} />
          </Routes>
        </div>
      </BrowserRouter>
    </Provider>
  );
}

export default App;
