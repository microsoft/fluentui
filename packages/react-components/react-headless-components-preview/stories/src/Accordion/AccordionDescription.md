An accordion groups sections of related content that can be opened and closed.

Accordions decrease cognitive load by letting people choose which sections of content they see, like questions in an FAQ. Never put information that's required for the current task inside an accordion. Consider a treatment that gives it more prominence.

Closed panels stay mounted and `inert` by default, so CSS can animate them using `[data-open]`. Set `unmountOnClose` on `AccordionPanel` to unmount closed content after its CSS exit animations and transitions end. Unmounting discards the panel's state and prevents find-in-page from seeing its closed content.
