import { useSyncExternalStore } from "react";

import {
  sidebarSectionVersion,
  sidebarSections,
  subscribeSidebarSections,
  type PluginSectionProps,
} from "./host";

/**
 * Sekce, které si zaregistrovaly pluginy. Vykreslují se v sidebaru tam, kde
 * dřív stála natvrdo napojená vzdálená připojení.
 */
export function PluginSidebarSections(props: PluginSectionProps) {
  useSyncExternalStore(subscribeSidebarSections, sidebarSectionVersion, sidebarSectionVersion);
  return (
    <>
      {sidebarSections().map(({ id, component: Section }) => (
        <Section key={id} {...props} />
      ))}
    </>
  );
}
