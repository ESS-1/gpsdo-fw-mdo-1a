#include "ui_graph.h"

#include "timer.h"

#include "fonts.h"
#include "st7735.h"


#define UI_GRAPH_Y_MIN   79
#define UI_GRAPH_Y_MID   40
#define UI_GRAPH_Y_MAX   1

#define UI_GRAPH_X_MIN   40

#define UI_GRAPH_Y_UNSET 0xFFFF

// We only support one graph at a time, so we use static variables to save few bytes of RAM
static uint32_t ui_graph_last_update   = 0;
static uint16_t ui_graph_previous_y    = UI_GRAPH_Y_UNSET;
static uint16_t ui_graph_scroll_offset = 0;


static void ui_graph_draw_static_elements(const UIElement* element, const GraphDefinition* graph_def)
{
    // Graph name
    ST7735_WriteStringNoWrap(element->x, element->y + 19, 10, graph_def->name, Font_7x10, UI_COLOR_GRAPH_LABEL, UI_COLOR_BG);

    // Graph min/mid/max labels
    ST7735_WriteStringNoWrap(element->x + 14, element->y + 70, 10, graph_def->label_min, Font_7x10, UI_COLOR_GRAPH_LEGEND, UI_COLOR_BG);
    ST7735_WriteStringNoWrap(element->x + 14, element->y + 36, 10, graph_def->label_mid, Font_7x10, UI_COLOR_GRAPH_LEGEND, UI_COLOR_BG);
    ST7735_WriteStringNoWrap(element->x + 14, element->y,      10, graph_def->label_max, Font_7x10, UI_COLOR_GRAPH_LEGEND, UI_COLOR_BG);

    // Graph grid
    ST7735_FillRectangle(element->x + UI_GRAPH_X_MIN - 4, element->y + UI_GRAPH_Y_MIN, element->width - UI_GRAPH_X_MIN + 4, 1, UI_COLOR_GRAPH_GRID);
    ST7735_FillRectangle(element->x + UI_GRAPH_X_MIN - 4, element->y + UI_GRAPH_Y_MID, element->width - UI_GRAPH_X_MIN + 4, 1, UI_COLOR_GRAPH_GRID);
    ST7735_FillRectangle(element->x + UI_GRAPH_X_MIN - 4, element->y + UI_GRAPH_Y_MAX, element->width - UI_GRAPH_X_MIN + 4, 1, UI_COLOR_GRAPH_GRID);

    ST7735_FillRectangle(element->x + UI_GRAPH_X_MIN - 1, element->y + 1, 1, element->height - 1, UI_COLOR_GRAPH_GRID);
}

static void ui_graph_draw_new_value(const UIElement* element, uint16_t x, int16_t current_value, bool current_value_good, const GraphDefinition* graph_def)
{
    // Always clear the newly exposed rightmost column and redraw grid lines, even on NO_DATA
    ST7735_FillRectangle(x, element->y, 1, element->height, UI_COLOR_BG);
    ST7735_DrawPixel(x, element->y + UI_GRAPH_Y_MIN, UI_COLOR_GRAPH_GRID);
    ST7735_DrawPixel(x, element->y + UI_GRAPH_Y_MID, UI_COLOR_GRAPH_GRID);
    ST7735_DrawPixel(x, element->y + UI_GRAPH_Y_MAX, UI_COLOR_GRAPH_GRID);

    // If the current value is "no data", we don't draw a trace and reset the last value Y position
    if ((current_value == UI_GRAPH_NO_DATA) || (graph_def->min_value >= graph_def->max_value)) {
        ui_graph_previous_y = UI_GRAPH_Y_UNSET;
        return;
    }

    int32_t value_range = (int32_t)graph_def->max_value - graph_def->min_value;
    int32_t value = current_value;

    // Clamp the value to the graph range
    if (value < graph_def->min_value) {
        value = graph_def->min_value;
    } else if (value > graph_def->max_value) {
        value = graph_def->max_value;
    }

    // Calculate the Y position of the current value
    uint16_t current_y = (uint16_t)(UI_GRAPH_Y_MIN - ((value - graph_def->min_value) * (UI_GRAPH_Y_MIN - UI_GRAPH_Y_MAX)) / value_range);
    uint16_t y_top = current_y, height = 1;

    if (ui_graph_previous_y != UI_GRAPH_Y_UNSET) {
        if (ui_graph_previous_y < current_y) {
            y_top = ui_graph_previous_y + 1;
            height = current_y - y_top + 1;
        } else if (ui_graph_previous_y > current_y) {
            y_top = current_y;
            height = ui_graph_previous_y - y_top;
        }
    }

    // Draw the value
    uint16_t color = current_value_good ? UI_COLOR_GRAPH_TRACE_GOOD : UI_COLOR_GRAPH_TRACE_BAD;
    ST7735_FillRectangle(x, element->y + y_top, 1, height, color);

    ui_graph_previous_y = current_y;
}

void ui_proc_graph(const UIElement* element, UICommand command, int32_t encoder_step,
    int16_t current_value, bool current_value_good, UIScreen* fallback_return_screen, const GraphDefinition* graph_def)
{
    // Draw static elements
    if (command & UICommand_Init) {
        // Clear old graph data
        timer_reset(&ui_graph_last_update);
        ui_graph_previous_y    = UI_GRAPH_Y_UNSET;
        ui_graph_scroll_offset = 0;

        // Draw static elements
        ui_graph_draw_static_elements(element, graph_def);

        // Set the scroll area for the graph
        if (element->width > UI_GRAPH_X_MIN) {
            ST7735_SetScrollArea(element->x + UI_GRAPH_X_MIN, element->x + element->width - 1);
        }
    }

    // Update graph trace
    if (timer_is_elapsed(&ui_graph_last_update, graph_def->update_interval_ms, true)) {
        if (element->width > UI_GRAPH_X_MIN) {
            uint16_t scroll_start = element->x + UI_GRAPH_X_MIN;
            uint16_t scroll_end   = element->x + element->width - 1;
            uint16_t scroll_width = scroll_end - scroll_start + 1;

            // Scroll the graph area to the left by 1 pixel
            ui_graph_scroll_offset = (ui_graph_scroll_offset + 1) % scroll_width;
            ST7735_SetScrollPosition(scroll_start, scroll_end, (int16_t)ui_graph_scroll_offset);

            // Calculate memory X coordinate currently displayed at the rightmost column
            uint16_t x = scroll_start + ((ui_graph_scroll_offset + scroll_width - 1) % scroll_width);

            // Draw new value
            ui_graph_draw_new_value(element, x, current_value, current_value_good, graph_def);
        }
    }

    if (command & UICommand_Click) {
        // Reset display scrolling parameters
        ST7735_ResetScroll();

        // Return to the previous screen
        ui_return_to_previous_screen(fallback_return_screen);
    }

    ui_default_element_proc(element, command, encoder_step);
}
