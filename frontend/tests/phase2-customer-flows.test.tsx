import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import i18n from '../src/i18n';
import { AppProviders, AppRoutes } from '../src/app/App';
import { FILM_JOB_STAGES } from '../src/types/domain';
import { FormatSelectorDeck } from '../src/components/spatial/FormatSelectorDeck';
import { FilmstripProgressRail } from '../src/components/spatial/FilmstripProgressRail';

describe('Phase 2 — Customer Core Flows (Discovery, Compare, Booking, Lifecycle, Light Table)', () => {
  beforeEach(async () => {
    window.localStorage.clear();
    window.localStorage.setItem('filmlab_lang', 'vi');
    window.localStorage.setItem('filmlab_demo_role', 'CUSTOMER');
    await i18n.changeLanguage('vi');
  });

  it('2A: renders accessible LabDiscovery filter IDs/names and objective LabCompare highlights', async () => {
    const user = userEvent.setup();
    render(
      <AppProviders>
        <MemoryRouter initialEntries={['/labs']}>
          <AppRoutes />
        </MemoryRouter>
      </AppProviders>,
    );

    await screen.findByRole('heading', { name: /Saigon Silver Darkroom/i });
    const requiredIds = [
      '#labs-reference-point',
      '#labs-search',
      '#labs-filter-city',
      '#labs-filter-format',
      '#labs-filter-process',
      '#labs-filter-radius',
      '#labs-sort',
      '#labs-filter-pickup',
    ];
    for (const sel of requiredIds) {
      const el = document.querySelector(sel);
      expect(el, `Expected element ${sel} to exist`).not.toBeNull();
      expect(el?.getAttribute('name')).toBeTruthy();
    }

    // Both approved labs are pre-selected by default or selectable; go to compare subnav
    const subnav = document.querySelector('nav[data-nav-scope="labs-subnav"]') as HTMLElement;
    await user.click(within(subnav).getByRole('link', { name: /So sánh Lab/i }));

    expect(await screen.findByText(/So sánh Film Lab & Bảng giá/i)).toBeInTheDocument();
    const highlighted = document.querySelectorAll('td[data-best="true"]');
    expect(highlighted.length).toBeGreaterThan(0);
    expect(screen.getByText(/không phải xếp hạng của FilmLab/i)).toBeInTheDocument();
  });

  it('2B: FormatSelectorDeck renders only supported lab services and updates CreateOrder total cleanly', async () => {
    const user = userEvent.setup();
    render(
      <AppProviders>
        <MemoryRouter initialEntries={['/customer/orders/new']}>
          <AppRoutes />
        </MemoryRouter>
      </AppProviders>,
    );

    const deck = await screen.findByTestId('format-selector-deck');
    expect(within(deck).getByRole('radio', { name: '35mm' })).toBeChecked();
    expect(within(deck).getByRole('radio', { name: /120/ })).toBeInTheDocument();

    // Selecting 120 switches to the lab's real 120 B&W TIFF Pro package (145.000 VND)
    await user.click(within(deck).getByRole('radio', { name: /120/ }));
    expect(screen.getAllByText(/145\.000/).length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText(/120 B&W Hand Dev \+ TIFF Pro Scan/i).length).toBeGreaterThan(0);
  });

  it('2B-unit: FormatSelectorDeck never invents formats/processes absent from lab services', () => {
    render(
      <FormatSelectorDeck
        namePrefix="unit-roll"
        selectedServiceId="svc-1"
        onSelect={() => {}}
        services={[
          {
            id: 'svc-1',
            labId: 'lab-1',
            name: '35mm B&W Basic',
            filmFormat: '35mm',
            processType: 'B&W',
            scanResolution: 'STANDARD',
            printOption: 'NONE',
            priceVnd: 60000,
            turnaroundHours: 24,
            isActive: true,
          },
        ]}
      />,
    );

    expect(screen.queryByRole('radio', { name: /120/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('radio', { name: 'C-41' })).not.toBeInTheDocument();
    expect(screen.queryByRole('radio', { name: 'E-6' })).not.toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'B&W' })).toBeChecked();
  });

  it('2C: CustomerOrdersPage renders 8-stage FilmstripProgressRail with real history and zero fake ETAs', async () => {
    render(
      <AppProviders>
        <MemoryRouter initialEntries={['/customer/orders']}>
          <AppRoutes />
        </MemoryRouter>
      </AppProviders>,
    );

    const rails = await screen.findAllByTestId(/filmstrip-rail-/);
    expect(rails.length).toBeGreaterThan(0);

    const firstRail = rails[0];
    const steps = within(firstRail).getAllByRole('listitem');
    expect(steps).toHaveLength(FILM_JOB_STAGES.length);
    const activeSteps = steps.filter((li) => li.getAttribute('aria-current') === 'step');
    expect(activeSteps).toHaveLength(1);
    expect(firstRail.textContent).not.toMatch(/ETA|dự kiến hoàn tất|estimated finish/i);
  });

  it('2C-unit: FilmstripProgressRail displays real timestamps only for recorded history stages', () => {
    render(
      <FilmstripProgressRail
        job={{
          id: 'job-1',
          orderId: 'order-1',
          orderCode: 'FL-TEST',
          orderItemId: 'item-1',
          customerId: 'cust-1',
          labId: 'lab-1',
          serviceNameSnapshot: '35mm C-41 Dev + Standard Scan',
          filmStock: 'Kodak Gold 200',
          filmFormat: '35mm',
          processType: 'C-41',
          scanResolution: 'STANDARD',
          stage: 'DEVELOPING',
          history: [
            {
              id: 'h-1',
              fromStage: null,
              toStage: 'WAITING_FOR_FILM',
              actorRole: 'SYSTEM',
              createdAt: '2026-12-01T08:00:00.000Z',
            },
            {
              id: 'h-2',
              fromStage: 'WAITING_FOR_FILM',
              toStage: 'DEVELOPING',
              actorRole: 'STAFF',
              note: 'Dipping C-41 tank #2',
              createdAt: '2026-12-01T10:30:00.000Z',
            },
          ],
        }}
      />,
    );

    expect(screen.getByText(/Dipping C-41 tank #2/)).toBeInTheDocument();
    const listItems = screen.getAllByRole('listitem');
    expect(listItems[2]).toHaveAttribute('data-state', 'current');
    expect(listItems[2]).toHaveAttribute('aria-current', 'step');
    expect(listItems[7]).toHaveAttribute('data-state', 'pending');
  });

  it('2D: DigitalArchivePage LightTableViewer supports loupe zoom, EXIF metadata, signed URL request & Escape close', async () => {
    const user = userEvent.setup();
    render(
      <AppProviders>
        <MemoryRouter initialEntries={['/customer/archive']}>
          <AppRoutes />
        </MemoryRouter>
      </AppProviders>,
    );

    const inspectBtn = await screen.findByRole('button', { name: 'Xem chi tiết' });
    await user.click(inspectBtn);

    const dialog = await screen.findByRole('dialog', { name: /Bàn đèn soi phim/i });
    const inspector = dialog.querySelector('aside') as HTMLElement;
    expect(within(inspector).getByText('Kodak Portra 400')).toBeInTheDocument();
    expect(within(inspector).getByText('Nikon FM2n')).toBeInTheDocument();
    expect(within(inspector).getByText('Nikkor 50mm f/1.4')).toBeInTheDocument();
    expect(within(inspector).getByText(/Chưa có dữ liệu phân tích CV/i)).toBeInTheDocument();

    // Loupe zoom progression: 1x -> 2x -> 3x -> reset 1x
    expect(within(dialog).getByText(/1x/)).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: /Phóng to kính lúp/i }));
    expect(within(dialog).getByText(/2x/)).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: /Phóng to kính lúp/i }));
    expect(within(dialog).getByText(/3x/)).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: /Khôi phục 1x/i }));
    expect(within(dialog).getByText(/1x/)).toBeInTheDocument();

    // Request signed URL right inside Light Table modal
    await user.click(within(dialog).getByRole('button', { name: /Lấy liên kết tải/i }));
    expect(await within(dialog).findByText(/Liên kết ký tạm thời sẵn sàng/i)).toBeInTheDocument();

    // Escape closes Light Table cleanly
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
