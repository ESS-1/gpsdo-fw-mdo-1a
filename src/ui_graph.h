#ifndef _UI_GRAPH_76149334C2AC_H_
#define _UI_GRAPH_76149334C2AC_H_

#include "ui_core.h"

#define UI_GRAPH_NO_DATA   ((int16_t)-32768)

typedef struct {
    int16_t min_value;
    int16_t max_value;

    uint32_t update_interval_ms;

    char name[6];
    char label_min[4];
    char label_mid[4];
    char label_max[4];
} GraphDefinition;

void ui_proc_graph(const UIElement* element, UICommand command, int32_t encoder_step,
    int16_t current_value, bool current_value_good, UIScreen* fallback_return_screen, const GraphDefinition* graph_def);

#endif
