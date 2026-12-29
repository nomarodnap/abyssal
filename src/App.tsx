import { useCallback, useEffect, useRef, useState } from 'react';
import {
  OCEAN_ZONES,
  SONAR_CONTACTS,
  type OceanZoneId,
  type SonarContactId,
} from './domain';
import { OceanCanvasStage } from './components/OceanCanvasStage';
import { TopTelemetryBar } from './components/hud/TopTelemetryBar';
import { TrenchMapRail } from './components/hud/TrenchMapRail';
import { AltimeterRail } from './components/hud/AltimeterRail';
import { ExpeditionSections } from './components/ExpeditionSections';
import { SpecimenField } from './components/specimens/SpecimenField';
import { SpecimenSvg } from './components/specimens/SpecimenSvg';
import { SubmersibleLogDrawer } from './components/SubmersibleLogDrawer';
import { useDiveLog } from './hooks/useDiveLog';
import {
  mapContactDepthToFieldProgress,
  useDiveController,
} from './hooks/useDiveController';

export function App() {
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

  const {
    logState,
    loggedIds,
    activeContact,
    openContact,
    closeContact,
    resetDiveLog,
  } = useDiveLog();

  const {
    telemetry,
    visualState,
    visualStateRef,
    spotlight,
    sonarState,
    reducedMotion,
    hydrophoneEnabled,
    toggleHydrophone,
    toggleSpotlight,
    playUiClick,
    handleOpenWaterClick,
    registerTargetElements,
    diveToZone,
    diveToDepth,
    jumpToTouchdown,
    ascendToSurface,
  } = useDiveController({
    scrollContainerRef,
    loggedIds,
    isLogOpen: activeContact !== null,
  });

  const handleSelectContact = useCallback(
    (contactId: SonarContactId) => {
      playUiClick();
      openContact(contactId);
    },
    [openContact, playUiClick],
  );

  const handleResetDiveLog = useCallback(() => {
    playUiClick();
    resetDiveLog();
  }, [playUiClick, resetDiveLog]);

  const handleCalloutSelect = useCallback(() => {
    playUiClick();
  }, [playUiClick]);

  const handleToggleHydrophone = useCallback(() => {
    void toggleHydrophone();
  }, [toggleHydrophone]);

  // Throttled, non-spammy polite live announcement updating ONLY on Ocean Zone change or Touchdown entry
  const latestDepthRef = useRef<number>(telemetry.depthMeters);
  latestDepthRef.current = telemetry.depthMeters;
  const prevZoneIdRef = useRef<OceanZoneId>(telemetry.zoneId);
  const prevTouchdownRef = useRef<boolean>(telemetry.isTouchdown);
  const [zoneAnnouncement, setZoneAnnouncement] = useState<string>('');

  useEffect(() => {
    const zoneChanged = telemetry.zoneId !== prevZoneIdRef.current;
    const enteredTouchdown = telemetry.isTouchdown && !prevTouchdownRef.current;
    prevZoneIdRef.current = telemetry.zoneId;
    prevTouchdownRef.current = telemetry.isTouchdown;

    if (!zoneChanged && !enteredTouchdown) {
      return;
    }

    const formattedMeters = Math.round(latestDepthRef.current).toLocaleString('en-US');
    if (enteredTouchdown) {
      setZoneAnnouncement(`Touchdown at Challenger Deep, ${formattedMeters} meters.`);
    } else {
      setZoneAnnouncement(`Entered ${telemetry.zoneName} Zone, ${formattedMeters} meters.`);
    }
  }, [telemetry.zoneId, telemetry.zoneName, telemetry.isTouchdown]);

  return (
    <div
      data-abyssal-dive="true"
      data-ocean-zone={telemetry.zoneId}
      data-active-pings={sonarState.pings.length}
      data-active-locks={sonarState.locks.length}
      onClick={handleOpenWaterClick}
      className="relative min-h-screen text-[#E6F1F5]"
    >
      {/* Layer 0: WebGL2 Ocean Shader, Documentary Plates, & 2D Canvas Marine Snow */}
      <OceanCanvasStage stateRef={visualStateRef} visualState={visualState} />

      {/* Dual-Edge Submersible HUD */}
      <TopTelemetryBar
        hydrophoneEnabled={hydrophoneEnabled}
        onToggleHydrophone={handleToggleHydrophone}
        spotlightOn={spotlight.isOn}
        spotlightAutoEngaged={spotlight.autoEngaged}
        onToggleSpotlight={toggleSpotlight}
        loggedCount={logState.loggedCount}
        totalCount={logState.totalCount}
        onJumpToTouchdown={jumpToTouchdown}
      />

      <TrenchMapRail
        zones={OCEAN_ZONES}
        telemetry={telemetry}
        onDiveToZone={diveToZone}
      />

      <AltimeterRail telemetry={telemetry} zones={OCEAN_ZONES} />

      {/* Vertical Expedition Water Column: Editorial Zones & Sonar Contacts on Exact Same Progress Track */}
      <div ref={scrollContainerRef} className="relative z-10">
        <ExpeditionSections
          zones={OCEAN_ZONES}
          contacts={SONAR_CONTACTS}
          loggedIds={logState.loggedIds}
          telemetry={telemetry}
          onInspectContact={handleSelectContact}
          onDiveToDepth={diveToDepth}
          onResetDiveLog={handleResetDiveLog}
          onAscendToSurface={ascendToSurface}
        />

        <SpecimenField
          contacts={SONAR_CONTACTS}
          depthToProgress={mapContactDepthToFieldProgress}
          currentDepthMeters={telemetry.depthMeters}
          darknessFactor={telemetry.darknessFactor}
          spotlight={spotlight}
          locks={sonarState.locks}
          loggedIds={loggedIds}
          reducedMotion={reducedMotion}
          onSelectContact={handleSelectContact}
          onRegisterTargetElements={registerTargetElements}
        />
      </div>

      {/* Submersible Log Native Top-Layer Modal Drawer */}
      <SubmersibleLogDrawer
        contact={activeContact}
        currentDepthMeters={telemetry.depthMeters}
        isLogged={activeContact !== null && loggedIds.has(activeContact.id)}
        onClose={closeContact}
        renderBlueprint={(contact, activeCalloutId) => (
          <SpecimenSvg
            contact={contact}
            variant="blueprint"
            activeCalloutId={activeCalloutId}
            reducedMotion={reducedMotion}
          />
        )}
        onCalloutSelect={handleCalloutSelect}
      />

      {/* Non-spammy polite live region for Ocean Zone transitions & Touchdown */}
      <div
        data-testid="ocean-zone-live-region"
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className="sr-only"
      >
        {zoneAnnouncement}
      </div>

      {/* Non-spammy live region for Active Sonar & Telemetry Lock announcements */}
      <div
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className="sr-only"
      >
        {sonarState.locks.length > 0
          ? `Telemetry Lock acquired on ${sonarState.locks.map((l) => l.name).join(', ')}.`
          : sonarState.pings.length > 0
            ? 'Active Sonar Ping dispatched.'
            : ''}
      </div>
    </div>
  );
}

export default App;
