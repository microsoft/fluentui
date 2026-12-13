// Named imports only - a namespace import keeps every export name as a string property in the minified output,
// which no consumer ships, and inflates the measured size.
import {
  AnnounceProvider,
  AriaLiveAnnouncer,
  renderAriaLiveAnnouncer,
  useAnnounce,
  useAriaLiveAnnouncer,
  useAriaLiveAnnouncerContextValues,
  useTypingAnnounce,
} from '@fluentui/react-headless-components-preview/aria';

console.log(
  AnnounceProvider,
  AriaLiveAnnouncer,
  renderAriaLiveAnnouncer,
  useAnnounce,
  useAriaLiveAnnouncer,
  useAriaLiveAnnouncerContextValues,
  useTypingAnnounce,
);

export default {
  name: '@fluentui/react-headless-components-preview/aria',
};
