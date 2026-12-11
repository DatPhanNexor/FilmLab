import { beforeEach, describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import i18n from '../src/i18n';
import { AppProviders, AppRoutes } from '../src/app/App';

describe('Phase 3 — Marketplace Showroom, Editorial Community & Explainable AI Studio', () => {
  beforeEach(async () => {
    window.localStorage.clear();
    window.localStorage.setItem('filmlab_lang', 'vi');
    window.localStorage.setItem('filmlab_demo_role', 'CUSTOMER');
    await i18n.changeLanguage('vi');
  });

  it('3A: renders Marketplace showroom cards cleanly with accessible filter/modal controls and Escape dismiss', async () => {
    const user = userEvent.setup();
    render(
      <AppProviders>
        <MemoryRouter initialEntries={['/marketplace']}>
          <AppRoutes />
        </MemoryRouter>
      </AppProviders>,
    );

    expect(await screen.findByText(/Nikon FM2n Chrome Body/i, {}, { timeout: 4000 })).toBeInTheDocument();
    expect(document.querySelectorAll('canvas')).toHaveLength(0);

    const search = document.querySelector('#mkt-search');
    expect(search).not.toBeNull();
    expect(search?.getAttribute('name')).toBe('search');

    // Open Sandbox offer modal and inspect explicit accessibility IDs/names + Escape dismiss
    const offerButtons = screen.getAllByRole('button', { name: /Gửi đề nghị/i });
    await user.click(offerButtons[0]);

    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByLabelText(/Loại đề nghị/i)).toHaveAttribute('name', 'offerType');
    expect(within(dialog).getByLabelText(/Mức giá đề xuất/i)).toHaveAttribute('name', 'offerPriceVnd');
    expect(within(dialog).getByLabelText(/Lời nhắn/i)).toHaveAttribute('name', 'note');

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('3B: renders Community editorial feed with tags, KB verification badges, accessible search, and real event bars', async () => {
    const user = userEvent.setup();
    render(
      <AppProviders>
        <MemoryRouter initialEntries={['/community']}>
          <AppRoutes />
        </MemoryRouter>
      </AppProviders>,
    );

    expect(await screen.findByText(/Push Processing HP5 Plus/i, {}, { timeout: 4000 })).toBeInTheDocument();
    expect(document.querySelectorAll('canvas')).toHaveLength(0);

    const search = document.querySelector('#comm-search');
    expect(search).not.toBeNull();
    expect(search?.getAttribute('name')).toBe('search');

    expect(screen.getByText('#B&W')).toBeInTheDocument();
    expect(screen.getByText(/12 người tham gia/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Kiến thức chuẩn hóa AI/i).length).toBeGreaterThan(0);

    await user.click(screen.getByRole('button', { name: 'Photowalk' }));
    expect(screen.queryByText(/Push Processing HP5 Plus/i)).not.toBeInTheDocument();
    expect(screen.getByText(/Saigon Morning 35mm Photowalk/i)).toBeInTheDocument();
  });

  it('3C: renders explainable AI Studio modules, RAG citations, keyboard-accessible Knowledge Graph, and split CV Honesty panel', async () => {
    const user = userEvent.setup();
    render(
      <AppProviders>
        <MemoryRouter initialEntries={['/ai']}>
          <AppRoutes />
        </MemoryRouter>
      </AppProviders>,
    );

    // Module 1: Citation grounding & injection isolation without WebGL overhead
    expect(document.querySelectorAll('canvas')).toHaveLength(0);
    const askInput = await screen.findByPlaceholderText(/nhiệt độ tráng C-41/i, {}, { timeout: 4000 });
    expect(askInput).toHaveAttribute('id', 'ai-question-input');
    expect(askInput).toHaveAttribute('name', 'question');

    await user.type(askInput, 'C-41 develops at what temperature?');
    await user.click(screen.getByRole('button', { name: /Gửi câu hỏi/i }));
    expect(await screen.findByText(/C-41 Color Negative Film Processing Standard/i)).toBeInTheDocument();

    // Module 3: Semantic search form IDs/names and vector metadata
    await user.click(screen.getByRole('tab', { name: /Tìm kiếm ngữ nghĩa/i }));
    const semQuery = await screen.findByPlaceholderText(/tráng đẩy phim đen trắng/i);
    expect(semQuery).toHaveAttribute('id', 'sem-query');
    expect(semQuery).toHaveAttribute('name', 'query');
    await user.type(semQuery, 'C-41 temperature');
    await user.click(screen.getByRole('button', { name: /Tìm kiếm ngữ nghĩa/i }));
    expect(await screen.findByText(/local-hashed-64d-cosine/i)).toBeInTheDocument();

    // Module 4: Keyboard-accessible Knowledge Graph nodes
    await user.click(screen.getByRole('tab', { name: /Đồ thị tri thức phim/i }));
    expect(document.querySelector('#kg-search')).toHaveAttribute('name', 'kgQuery');
    const svgNode = screen.getByRole('button', { name: /Ilford HP5 Plus 400 \(Dòng phim\)/i });
    svgNode.focus();
    await user.keyboard('{Enter}');
    expect(screen.getByText(/Liên kết của thực thể: Ilford HP5 Plus 400/i)).toBeInTheDocument();

    // Module 5: Split Heuristic Telemetry vs ONNX NOT_EVALUATED panel behind strict consent gate
    await user.click(screen.getByRole('tab', { name: /Kiểm tra ảnh scan/i }));
    const consentBox = screen.getByRole('checkbox');
    expect(consentBox).toHaveAttribute('id', 'cv-consent');
    expect(consentBox).toHaveAttribute('name', 'aiConsent');

    await user.click(consentBox);
    await user.click(screen.getByRole('button', { name: /Chạy kiểm tra chất lượng/i }));
    expect(await screen.findByText(/ONNX \(NOT_EVALUATED\):/i)).toBeInTheDocument();
  });

  it('3D: switches VI <-> EN cleanly across AI Studio without breaking active module state', async () => {
    const user = userEvent.setup();
    render(
      <AppProviders>
        <MemoryRouter initialEntries={['/ai']}>
          <AppRoutes />
        </MemoryRouter>
      </AppProviders>,
    );

    await user.click(await screen.findByRole('tab', { name: /Đồ thị tri thức phim/i }));
    await user.click(screen.getByRole('button', { name: 'English' }));

    expect(screen.getByRole('tab', { name: /Knowledge Graph/i })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText(/Film Photography Knowledge Graph/i)).toBeInTheDocument();
  });
});
