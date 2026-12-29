import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ArtifactContact, SpecimenContact } from '../../src/domain/types';
import { SubmersibleLogDrawer } from '../../src/components/SubmersibleLogDrawer';

const triesteMarkerFixture: ArtifactContact = {
  kind: 'artifact',
  id: 'trieste-1960-marker',
  name: 'Trieste 1960 Descent Marker',
  classificationTag: 'HISTORICAL MONUMENT',
  zoneId: 'hadal',
  depthMeters: 10916,
  coordinates: "11°22.4'N 142°35.5'E",
  horizontalPercent: 50,
  accentHex: '#FFE5B4',
  originYear: '1960',
  statusSpec: 'In-situ Monument',
  pressureEnvironment: '1,078 ATM',
  dimensionsSpec: '1.2m × 0.8m titanium plaque',
  fieldNote:
    'Commemorates the 23 January 1960 crewed descent of bathyscaphe Trieste by Jacques Piccard and Don Walsh into Challenger Deep.',
  callouts: [
    {
      id: 'plaque-face',
      label: 'Engraved Titanium Faceplate',
      detail: 'Laser-etched coordinates and bathyscaphe Trieste mission seal resisting hadal corrosion.',
      xPercent: 48,
      yPercent: 42,
    },
    {
      id: 'ballast-anchor',
      label: 'Sintered Iron Ballast Base',
      detail: 'Weighted foot embedded in diatomaceous ooze to maintain upright orientation.',
      xPercent: 50,
      yPercent: 78,
    },
  ],
};

const vampireSquidFixture: SpecimenContact = {
  kind: 'specimen',
  id: 'vampire-squid',
  name: 'Vampire Squid',
  scientificName: 'Vampyroteuthis infernalis',
  zoneId: 'twilight',
  depthMeters: 780,
  coordinates: "11°22.5'N 142°35.6'E",
  horizontalPercent: 62,
  accentHex: '#00F5D4',
  habitatMinDepthMeters: 600,
  habitatMaxDepthMeters: 1200,
  pressureTolerance: '60 – 120 ATM',
  bioluminescenceWavelengthNm: 475,
  opticalSignature: '475 nm Electric Cyan Photophores',
  sizeSpec: '30 cm mantle length',
  bioluminescentCueIntensity: 0.7,
  maxDriftPx: 24,
  fieldNote:
    'A phylogenetic relic thriving in the oxygen minimum zone, detaching luminous mucus clouds rather than ink when startled.',
  callouts: [
    {
      id: 'photophores',
      label: 'Arm-Tip Photophores',
      detail: 'Bioluminescent organs emit glowing mucus plumes to disorient mesopelagic predators.',
      xPercent: 24,
      yPercent: 68,
    },
    {
      id: 'filaments',
      label: 'Retractile Sensory Filaments',
      detail: 'Paired velar filaments harvest drifting marine snow without expending hunting energy.',
      xPercent: 52,
      yPercent: 40,
    },
    {
      id: 'cloak',
      label: 'Webbed Mantle Cloak',
      detail: 'Inverts into a protective pineapple posture lined with harmless fleshy cirri.',
      xPercent: 74,
      yPercent: 55,
    },
  ],
};

describe('SubmersibleLogDrawer — native modal dialog contract', () => {
  it('opens a native <dialog closedby="any"> via showModal() without redundant ARIA or bare flex, and syncs onClose cleanly', async () => {
    const user = userEvent.setup();
    const showModalSpy = vi.spyOn(HTMLDialogElement.prototype, 'showModal');
    const closeSpy = vi.spyOn(HTMLDialogElement.prototype, 'close');
    const onClose = vi.fn();

    const { rerender } = render(
      <SubmersibleLogDrawer
        contact={vampireSquidFixture}
        currentDepthMeters={780}
        isLogged={true}
        onClose={onClose}
      />,
    );

    const dialog = document.querySelector('dialog');
    expect(dialog).not.toBeNull();
    expect(dialog).toHaveAttribute('closedby', 'any');
    expect(dialog).toHaveAttribute('data-no-sonar', 'true');
    expect(dialog).toHaveAttribute('aria-labelledby');
    expect(dialog).not.toHaveAttribute('role');
    expect(dialog).not.toHaveAttribute('aria-modal');
    expect(showModalSpy).toHaveBeenCalledTimes(1);
    expect(dialog).toHaveAttribute('open');

    // Layout must be scoped to open state (never bare flex/grid on <dialog>)
    const classTokens = (dialog?.className ?? '').split(/\s+/);
    expect(classTokens).not.toContain('flex');
    expect(classTokens).not.toContain('grid');
    expect(classTokens).toContain('open:flex');
    expect(classTokens).toContain('submersible-log-dialog');

    // Clicking the visible Close button closes via native dialog.close() and resets returnValue
    if (dialog) {
      dialog.returnValue = 'stale-value';
    }
    const closeButton = screen.getByRole('button', { name: /close/i });
    await user.click(closeButton);

    expect(closeSpy).toHaveBeenCalledTimes(1);
    expect(dialog?.returnValue).toBe('');
    expect(onClose).toHaveBeenCalledTimes(1);

    // Sync parent state to null after user closed, then reopen to test controlled prop close
    rerender(
      <SubmersibleLogDrawer
        contact={null}
        currentDepthMeters={780}
        isLogged={true}
        onClose={onClose}
      />,
    );
    rerender(
      <SubmersibleLogDrawer
        contact={vampireSquidFixture}
        currentDepthMeters={780}
        isLogged={true}
        onClose={onClose}
      />,
    );
    expect(dialog).toHaveAttribute('open');

    // Controlled close when parent sets contact to null does not spuriously invoke onClose again
    rerender(
      <SubmersibleLogDrawer
        contact={null}
        currentDepthMeters={780}
        isLogged={true}
        onClose={onClose}
      />,
    );
    expect(dialog).not.toHaveAttribute('open');
    expect(onClose).toHaveBeenCalledTimes(1);

    // Native close event (e.g., Esc dismissal) syncs React onClose and clears returnValue
    rerender(
      <SubmersibleLogDrawer
        contact={vampireSquidFixture}
        currentDepthMeters={780}
        isLogged={true}
        onClose={onClose}
      />,
    );
    if (dialog) {
      dialog.returnValue = 'escape';
      fireEvent(dialog, new Event('close'));
    }
    expect(dialog?.returnValue).toBe('');
    expect(onClose).toHaveBeenCalledTimes(2);

    showModalSpy.mockRestore();
    closeSpy.mockRestore();
  });
});

describe('SubmersibleLogDrawer — Specimen template', () => {
  it('renders Specimen identity, interactive Anatomy Blueprint pins, Habitat Depth Range bar, telemetry specs, and fieldNote', async () => {
    const user = userEvent.setup();
    const onCalloutSelect = vi.fn();
    const renderBlueprint = vi.fn((contact, activeCalloutId) => (
      <div data-testid="custom-blueprint">
        Blueprint for {contact.id} (active: {activeCalloutId ?? 'none'})
      </div>
    ));

    render(
      <SubmersibleLogDrawer
        contact={vampireSquidFixture}
        currentDepthMeters={820}
        isLogged={true}
        onClose={vi.fn()}
        renderBlueprint={renderBlueprint}
        onCalloutSelect={onCalloutSelect}
      />,
    );

    // Editorial common name + italicized Latin binomial + badges
    expect(screen.getByRole('heading', { name: 'Vampire Squid' })).toBeInTheDocument();
    const binomial = screen.getByText('Vampyroteuthis infernalis');
    expect(binomial).toBeInTheDocument();
    expect(binomial.className).toContain('italic');
    expect(screen.getByText('SPECIMEN')).toBeInTheDocument();
    expect(screen.getByText('LOGGED')).toBeInTheDocument();

    // Custom Anatomy Blueprint callback receives contact & initial active callout
    expect(screen.getByTestId('custom-blueprint')).toHaveTextContent(
      'Blueprint for vampire-squid (active: photophores)',
    );
    expect(screen.getByText(vampireSquidFixture.callouts[0].detail)).toBeInTheDocument();

    // Clicking another callout pin switches active label & detail and invokes onCalloutSelect
    const secondPin = screen.getByRole('button', {
      name: /Retractile Sensory Filaments/i,
    });
    expect(secondPin).toHaveAttribute('aria-pressed', 'false');

    await user.click(secondPin);

    expect(secondPin).toHaveAttribute('aria-pressed', 'true');
    expect(onCalloutSelect).toHaveBeenCalledWith('filaments');
    expect(screen.getByText(vampireSquidFixture.callouts[1].detail)).toBeInTheDocument();
    expect(screen.getByTestId('custom-blueprint')).toHaveTextContent(
      'Blueprint for vampire-squid (active: filaments)',
    );

    // Habitat Depth Range bar on 0-11,000m with primary Encounter Depth marker, secondary Dive Depth marker, and forced-colors borders
    expect(screen.getByText(/Habitat Depth Range/i)).toBeInTheDocument();
    expect(screen.getByText(/600m – 1,200m/)).toBeInTheDocument();
    expect(screen.getByText('0m')).toBeInTheDocument();
    expect(screen.getByText('11,000m')).toBeInTheDocument();
    expect(screen.getByText(/Encounter Depth:\s*780m/i)).toBeInTheDocument();
    expect(screen.getByText(/Dive:\s*820m/i)).toBeInTheDocument();

    const rangeFill = screen.getByTestId('habitat-depth-range-fill');
    expect(rangeFill.className).toContain('border');
    expect(rangeFill.className).toContain('border-[#00F5D4]');

    const encounterMarker = screen.getByTestId('habitat-encounter-depth-marker');
    expect(encounterMarker.className).toContain('border');
    expect(encounterMarker.className).toContain('border-[#FFE5B4]');
    expect(screen.getByTestId('habitat-current-depth-marker')).toBeInTheDocument();

    // Telemetry specs (including Encounter Depth) & editorial field note
    expect(screen.getByText('60 – 120 ATM')).toBeInTheDocument();
    expect(screen.getByText('475 nm Electric Cyan Photophores')).toBeInTheDocument();
    expect(screen.getByText('30 cm mantle length')).toBeInTheDocument();
    expect(screen.getByText('ENCOUNTER DEPTH')).toBeInTheDocument();
    expect(screen.getByText('780m')).toBeInTheDocument();
    expect(screen.getByText("11°22.5'N 142°35.6'E")).toBeInTheDocument();
    expect(screen.getByText(vampireSquidFixture.fieldNote)).toBeInTheDocument();
  });

  it('renders a clean fallback Anatomy Blueprint schematic when renderBlueprint is omitted and hides secondary Dive marker at exact Encounter Depth', () => {
    render(
      <SubmersibleLogDrawer
        contact={vampireSquidFixture}
        currentDepthMeters={780}
        isLogged={false}
        onClose={vi.fn()}
      />,
    );

    expect(screen.getByTestId('default-anatomy-blueprint')).toBeInTheDocument();
    expect(screen.queryByText('LOGGED')).not.toBeInTheDocument();
    expect(screen.getByTestId('habitat-encounter-depth-marker')).toBeInTheDocument();
    expect(screen.queryByTestId('habitat-current-depth-marker')).not.toBeInTheDocument();
  });
});

describe('SubmersibleLogDrawer — Artifact template', () => {
  it('renders Artifact classification tag, ARTIFACT + LOGGED badges, interactive callout pins, specs, and fieldNote', async () => {
    const user = userEvent.setup();
    const onCalloutSelect = vi.fn();

    render(
      <SubmersibleLogDrawer
        contact={triesteMarkerFixture}
        currentDepthMeters={10916}
        isLogged={true}
        onClose={vi.fn()}
        onCalloutSelect={onCalloutSelect}
      />,
    );

    expect(screen.getByRole('heading', { name: 'Trieste 1960 Descent Marker' })).toBeInTheDocument();
    expect(screen.getByText('HISTORICAL MONUMENT')).toBeInTheDocument();
    expect(screen.getByText('ARTIFACT')).toBeInTheDocument();
    expect(screen.queryByText('SPECIMEN')).not.toBeInTheDocument();
    expect(screen.getByText('LOGGED')).toBeInTheDocument();

    // Artifact callout pins switch active detail
    expect(screen.getByText(triesteMarkerFixture.callouts[0].detail)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Sintered Iron Ballast Base/i }));
    expect(onCalloutSelect).toHaveBeenCalledWith('ballast-anchor');
    expect(screen.getByText(triesteMarkerFixture.callouts[1].detail)).toBeInTheDocument();

    // Artifact telemetry specs & editorial field note
    expect(screen.getByText('1960')).toBeInTheDocument();
    expect(screen.getByText('In-situ Monument')).toBeInTheDocument();
    expect(screen.getByText('1,078 ATM')).toBeInTheDocument();
    expect(screen.getByText('1.2m × 0.8m titanium plaque')).toBeInTheDocument();
    expect(screen.getByText('10,916m')).toBeInTheDocument();
    expect(screen.getByText("11°22.4'N 142°35.5'E")).toBeInTheDocument();
    expect(screen.getByText(triesteMarkerFixture.fieldNote)).toBeInTheDocument();

    // Habitat Depth Range bar is Specimen-only
    expect(screen.queryByText(/Habitat Depth Range/i)).not.toBeInTheDocument();
  });

  it('resets active callout selection cleanly when switching from a Specimen to an Artifact', async () => {
    const user = userEvent.setup();

    const { rerender } = render(
      <SubmersibleLogDrawer
        contact={vampireSquidFixture}
        currentDepthMeters={780}
        isLogged={true}
        onClose={vi.fn()}
      />,
    );

    await user.click(screen.getByRole('button', { name: /Webbed Mantle Cloak/i }));
    expect(screen.getByText(vampireSquidFixture.callouts[2].detail)).toBeInTheDocument();

    rerender(
      <SubmersibleLogDrawer
        contact={triesteMarkerFixture}
        currentDepthMeters={10916}
        isLogged={true}
        onClose={vi.fn()}
      />,
    );

    expect(screen.getByRole('heading', { name: 'Trieste 1960 Descent Marker' })).toBeInTheDocument();
    expect(screen.getByText(triesteMarkerFixture.callouts[0].detail)).toBeInTheDocument();
  });
});

describe('SubmersibleLogDrawer — Safari light-dismiss fallback', () => {
  const dispatchPointer = (
    target: HTMLElement,
    type: 'pointerdown' | 'pointerup' | 'pointercancel',
    clientX: number,
    clientY: number,
  ) => {
    const event = new MouseEvent(type, {
      bubbles: true,
      cancelable: true,
      clientX,
      clientY,
      button: 0,
    });
    fireEvent(target, event);
  };

  const mockDrawerRect = (dialog: HTMLDialogElement) => {
    vi.spyOn(dialog, 'getBoundingClientRect').mockReturnValue({
      x: 768,
      y: 0,
      top: 0,
      left: 768,
      right: 1280,
      bottom: 900,
      width: 512,
      height: 900,
      toJSON: () => ({}),
    });
  };

  it('closes when both pointerdown and pointerup fall outside dialog bounds if closedBy is unsupported', () => {
    const onClose = vi.fn();
    render(
      <SubmersibleLogDrawer
        contact={vampireSquidFixture}
        currentDepthMeters={780}
        isLogged={true}
        onClose={onClose}
      />,
    );

    const dialog = document.querySelector('dialog') as HTMLDialogElement;
    mockDrawerRect(dialog);

    // Clicking inside does NOT close
    dispatchPointer(dialog, 'pointerdown', 900, 200);
    dispatchPointer(dialog, 'pointerup', 900, 200);
    expect(onClose).not.toHaveBeenCalled();

    // Dragging text selection from inside drawer to backdrop outside does NOT close
    dispatchPointer(dialog, 'pointerdown', 900, 200);
    dispatchPointer(dialog, 'pointerup', 200, 200);
    expect(onClose).not.toHaveBeenCalled();

    // Pressing outside and releasing inside does NOT close
    dispatchPointer(dialog, 'pointerdown', 200, 200);
    dispatchPointer(dialog, 'pointerup', 900, 200);
    expect(onClose).not.toHaveBeenCalled();

    // Pressing AND releasing outside dialog bounds triggers native dialog.close() -> onClose
    dispatchPointer(dialog, 'pointerdown', 200, 200);
    dispatchPointer(dialog, 'pointerup', 210, 205);
    expect(dialog).not.toHaveAttribute('open');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('defers to native closedby when HTMLDialogElement.prototype.closedBy is supported', () => {
    const hadClosedBy = 'closedBy' in HTMLDialogElement.prototype;
    if (!hadClosedBy) {
      Object.defineProperty(HTMLDialogElement.prototype, 'closedBy', {
        configurable: true,
        writable: true,
        value: 'any',
      });
    }

    try {
      const onClose = vi.fn();
      render(
        <SubmersibleLogDrawer
          contact={vampireSquidFixture}
          currentDepthMeters={780}
          isLogged={true}
          onClose={onClose}
        />,
      );

      const dialog = document.querySelector('dialog') as HTMLDialogElement;
      mockDrawerRect(dialog);

      dispatchPointer(dialog, 'pointerdown', 200, 200);
      dispatchPointer(dialog, 'pointerup', 200, 200);

      expect(dialog).toHaveAttribute('open');
      expect(onClose).not.toHaveBeenCalled();
    } finally {
      if (!hadClosedBy) {
        delete (HTMLDialogElement.prototype as unknown as Record<string, unknown>).closedBy;
      }
    }
  });
});
