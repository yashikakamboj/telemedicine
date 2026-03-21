import type { LiveScreen } from "@/lib/live-types";
import type { LiveScreenProps } from "@/components/live/screens/common";
import ContentScreen from "@/components/live/screens/ContentScreen";
import SingleSelectScreen from "@/components/live/screens/SingleSelectScreen";
import MultiSelectScreen from "@/components/live/screens/MultiSelectScreen";
import TextScreen from "@/components/live/screens/TextScreen";
import NumberScreen from "@/components/live/screens/NumberScreen";
import DateScreen from "@/components/live/screens/DateScreen";
import AutocompleteScreen from "@/components/live/screens/AutocompleteScreen";
import CompositeScreen from "@/components/live/screens/CompositeScreen";
import ConsentScreen from "@/components/live/screens/ConsentScreen";
import ReviewScreen from "@/components/live/screens/ReviewScreen";
import InterstitialScreen from "@/components/live/screens/InterstitialScreen";
import TerminalScreen from "@/components/live/screens/TerminalScreen";

interface FormScreenRendererProps extends LiveScreenProps {
  screen: LiveScreen;
}

export default function FormScreenRenderer(props: FormScreenRendererProps) {
  const { screen } = props;

  switch (screen.type) {
    case "content":
      return <ContentScreen {...props} />;
    case "single_select":
      return <SingleSelectScreen {...props} />;
    case "multi_select":
      return <MultiSelectScreen {...props} />;
    case "autocomplete":
      return <AutocompleteScreen {...props} />;
    case "text":
      return <TextScreen {...props} />;
    case "number":
      return <NumberScreen {...props} />;
    case "date":
      return <DateScreen {...props} />;
    case "composite":
      return <CompositeScreen {...props} />;
    case "consent":
      return <ConsentScreen {...props} />;
    case "review":
      return <ReviewScreen {...props} />;
    case "interstitial":
      return <InterstitialScreen {...props} />;
    case "terminal":
      return <TerminalScreen {...props} />;
    default:
      return <ContentScreen {...props} />;
  }
}
