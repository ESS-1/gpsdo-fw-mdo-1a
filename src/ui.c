#include "ui.h"
#include "ui_helpers.h"
#include "ui_msgbox.h"
#include "ui_graph.h"

#include "gpsdo_main.h"
#include "int.h"
#include "gps.h"
#include "cdcio.h"
#include "eeprom.h"
#include "frequency.h"
#include "pll.h"
#include "pll_presets.h"
#include "adc_mon.h"
#include "timer.h"
#include "trend8_t.h"

#include "icons.h"
#include "fonts.h"
#include "st7735.h"
#include "boot_data_defs.h"
#include "flash_sections.h"

#include <stdio.h>
#include <inttypes.h>
#include <string.h>


//------------------------------------------------------------------------------
// Trend Definitions
//------------------------------------------------------------------------------
typedef struct {
    uint16_t samples_per_bar;
    uint16_t bars_per_grid;
    uint32_t samples_per_grid;

    uint16_t major_tick_step;
    uint16_t minor_tick_step;
} TrendHScale;

static uint8_t ui_trend_active_h_scale = UI_Trend_HScale_2min;
static uint8_t ui_trend_active_v_scale = UI_Trend_VScale_2ppb;

#define UI_TREND_BUFFER_SIZE      7200 // 2 hours
#define UI_TREND_UPDATE_PERIOD_MS 1000 // 1 second
#define UI_TREND_HEIGHT           21   // 21 pixel

static trend8_t ui_trend_data[UI_TREND_BUFFER_SIZE] = { 0 };
static uint32_t ui_trend_data_end_idx               = 0;
static uint32_t ui_trend_data_size                  = 0;
static uint32_t ui_trend_scroll_offset              = 0;
static uint32_t ui_trend_last_update                = 0;
static bool     ui_trend_sample_added               = false;

// 'bars_per_grid' of all supported H Scales must be evenly divisible by UI_TREND_FRAME_BUFFER_NUM_BARS,
// otherwise the trend will not be fully rendered.
#define UI_TREND_FRAME_BUFFER_NUM_BARS 10 // Can be reduced to 5 to save memory with minimal performance degradation

static uint16_t ui_trend_frame_buffer[UI_TREND_HEIGHT * UI_TREND_FRAME_BUFFER_NUM_BARS] = { 0 };

static const TrendHScale ui_trend_h_scales[UI_Trend_HScale_Max + 1] = {
    { 1,  1,   1  * 1,   1,  1  }, // UI_Trend_HScale_Auto - dummy entry
    { 1,  120, 1  * 120, 30, 10 }, // UI_Trend_HScale_2min
    { 2,  150, 2  * 150, 30, 15 }, // UI_Trend_HScale_5min
    { 4,  150, 4  * 150, 30, 15 }, // UI_Trend_HScale_10min
    { 8,  150, 8  * 150, 75, 15 }, // UI_Trend_HScale_20min
    { 15, 160, 15 * 160, 40, 8  }, // UI_Trend_HScale_40min
    { 24, 150, 24 * 150, 75, 25 }, // UI_Trend_HScale_1h
    { 48, 150, 48 * 150, 75, 25 }, // UI_Trend_HScale_2h
};

static const uint32_t ui_trend_v_scales[UI_Trend_VScale_Max + 1] = {
    1,       // UI_Trend_VScale_Auto - dummy entry
    2'00,    // UI_Trend_VScale_2ppb
    5'00,    // UI_Trend_VScale_5ppb
    10'00,   // UI_Trend_VScale_10ppb
    20'00,   // UI_Trend_VScale_20ppb
    50'00,   // UI_Trend_VScale_50ppb
    100'00,  // UI_Trend_VScale_100ppb
    200'00,  // UI_Trend_VScale_200ppb
    500'00,  // UI_Trend_VScale_500ppb
    1000'00, // UI_Trend_VScale_1000ppb
};


//------------------------------------------------------------------------------
// Common Elements
//------------------------------------------------------------------------------
static void ui_proc_back(const UIElement* element, UICommand command, int32_t encoder_step);
static void ui_proc_monitor_vusb_flex(const UIElement* element, UICommand command, int32_t encoder_step, uint16_t* ui_cache, uint16_t value_offset);
static void ui_proc_monitor_vusb(const UIElement* element, UICommand command, int32_t encoder_step, uint16_t* ui_cache);
static void ui_proc_monitor_vdd_flex(const UIElement* element, UICommand command, int32_t encoder_step, uint16_t* ui_cache,
    const char* label, uint16_t value_offset);
static void ui_proc_monitor_vdd(const UIElement* element, UICommand command, int32_t encoder_step, uint16_t* ui_cache);
static void ui_proc_monitor_temp_flex(const UIElement* element, UICommand command, int32_t encoder_step, int16_t* ui_cache,
    const char* label, uint16_t value_offset);
static void ui_proc_monitor_temp(const UIElement* element, UICommand command, int32_t encoder_step, int16_t* ui_cache);


//------------------------------------------------------------------------------
// Main UI Screen Layout
//------------------------------------------------------------------------------
// Top line
static void ui_proc_main_menu(const UIElement* element, UICommand command, int32_t encoder_step);
static void ui_proc_save(const UIElement* element, UICommand command, int32_t encoder_step);
static void ui_proc_gps(const UIElement* element, UICommand command, int32_t encoder_step);
static void ui_proc_ppb(const UIElement* element, UICommand command, int32_t encoder_step);
static void ui_proc_usb(const UIElement* element, UICommand command, int32_t encoder_step);
// Main part
static void ui_proc_datetime(const UIElement* element, UICommand command, int32_t encoder_step);
static void ui_proc_pps(const UIElement* element, UICommand command, int32_t encoder_step);
static void ui_proc_status(const UIElement* element, UICommand command, int32_t encoder_step);
static void ui_proc_out1_drv_str(const UIElement* element, UICommand command, int32_t encoder_step);
static void ui_proc_out1_freq(const UIElement* element, UICommand command, int32_t encoder_step);
static void ui_proc_out2_drv_str(const UIElement* element, UICommand command, int32_t encoder_step);
static void ui_proc_out2_freq(const UIElement* element, UICommand command, int32_t encoder_step);
static void ui_proc_pwm(const UIElement* element, UICommand command, int32_t encoder_step);
// Trend
static void ui_proc_trend_h(const UIElement* element, UICommand command, int32_t encoder_step);
static void ui_proc_trend_v(const UIElement* element, UICommand command, int32_t encoder_step);
static void ui_proc_trend_timemarks(const UIElement* element, UICommand command, int32_t encoder_step);
static void ui_proc_trend_graph(const UIElement* element, UICommand command, int32_t encoder_step);
static void ui_proc_trend_scroll(const UIElement* element, UICommand command, int32_t encoder_step);

static const UIElement ui_main_screen_elements[] = {
    // Top line
    { 1,   1, 14, 16, UI_STYLE_FOCUSABLE, ui_proc_main_menu },
    { 16,  1, 15, 16, UI_STYLE_FOCUSABLE, ui_proc_save      },
    { 32,  1, 38, 16, UI_STYLE_FOCUSABLE, ui_proc_gps       },
    { 71,  1, 71, 16, UI_STYLE_FOCUSABLE, ui_proc_ppb       },
    { 143, 1, 16, 16, UI_STYLE_FOCUSABLE, ui_proc_usb       },
    // Main part
    { 1,   19, 140, 11, UI_STYLE_FOCUSABLE | UI_STYLE_INPUT_CAPTURING, ui_proc_datetime        },
    { 142, 20, 17,  9,  UI_STYLE_FOCUSABLE,                            ui_proc_pps             },
    { 1,   31, 17,  12, UI_STYLE_FOCUSABLE,                            ui_proc_status          },
//  { 1,   44, 17,  7 } - empty space reserved for the warm-up countdown timer drawn by 'ui_proc_status'
    { 21,  31, 21,  10, UI_STYLE_FOCUSABLE | UI_STYLE_INPUT_CAPTURING, ui_proc_out1_drv_str    },
    { 43,  31, 28,  10, UI_STYLE_FOCUSABLE | UI_STYLE_INPUT_CAPTURING, ui_proc_out1_freq       },
    { 81,  31, 21,  10, UI_STYLE_FOCUSABLE | UI_STYLE_INPUT_CAPTURING, ui_proc_out2_drv_str    },
    { 103, 31, 56,  10, UI_STYLE_FOCUSABLE | UI_STYLE_INPUT_CAPTURING, ui_proc_out2_freq       },
    { 21,  42, 63,  10, UI_STYLE_FOCUSABLE,                            ui_proc_pwm             },
    // Trend
    { 87,  42, 35,  10, UI_STYLE_FOCUSABLE | UI_STYLE_INPUT_CAPTURING, ui_proc_trend_h         },
    { 124, 42, 35,  10, UI_STYLE_FOCUSABLE | UI_STYLE_INPUT_CAPTURING, ui_proc_trend_v         },
    { 0,   53, 160,  2, UI_STYLE_NONE,                                 ui_proc_trend_timemarks },
    { 0,   55, 160, UI_TREND_HEIGHT, UI_STYLE_NONE,                    ui_proc_trend_graph     },
    { 1,   77, 158,  2, UI_STYLE_FOCUSABLE | UI_STYLE_INPUT_CAPTURING, ui_proc_trend_scroll    },
};

UIScreen ui_main_screen = {
    ui_main_screen_elements,
    NULL,
    ARRAY_SIZE(ui_main_screen_elements),
    false,
};


//------------------------------------------------------------------------------
// Device Status Screen Layout
//------------------------------------------------------------------------------
static void ui_proc_device_status_pll(const UIElement* element, UICommand command, int32_t encoder_step);
static void ui_proc_device_status_vusb_mon(const UIElement* element, UICommand command, int32_t encoder_step);
static void ui_proc_device_status_vusb_status(const UIElement* element, UICommand command, int32_t encoder_step);
static void ui_proc_device_status_vdd_mon(const UIElement* element, UICommand command, int32_t encoder_step);
static void ui_proc_device_status_vdd_status(const UIElement* element, UICommand command, int32_t encoder_step);
static void ui_proc_device_status_temp_mon(const UIElement* element, UICommand command, int32_t encoder_step);
static void ui_proc_device_status_temp_status(const UIElement* element, UICommand command, int32_t encoder_step);
static void ui_proc_device_status_warmup(const UIElement* element, UICommand command, int32_t encoder_step);

static const UIElement ui_device_status_screen_elements[] = {
    // Header
    { 1,  1,  15,  16, UI_STYLE_FOCUSABLE, ui_proc_back                      },
    // Content
    { 22, 5,  133, 23, UI_STYLE_NONE,      ui_proc_device_status_pll         },
    { 1,  30, 91,  11, UI_STYLE_FOCUSABLE, ui_proc_device_status_vusb_mon    },
    { 99, 30, 56,  11, UI_STYLE_NONE,      ui_proc_device_status_vusb_status },
    { 1,  42, 91,  11, UI_STYLE_FOCUSABLE, ui_proc_device_status_vdd_mon     },
    { 99, 42, 56,  11, UI_STYLE_NONE,      ui_proc_device_status_vdd_status  },
    { 1,  54, 91,  11, UI_STYLE_FOCUSABLE, ui_proc_device_status_temp_mon    },
    { 99, 54, 56,  11, UI_STYLE_NONE,      ui_proc_device_status_temp_status },
    { 1,  68, 154, 11, UI_STYLE_NONE,      ui_proc_device_status_warmup      },
};

UIScreen ui_device_status_screen = {
    ui_device_status_screen_elements,
    NULL,
    ARRAY_SIZE(ui_device_status_screen_elements),
    false,
};


//------------------------------------------------------------------------------
// Main Menu Screen Layout
//------------------------------------------------------------------------------
// Header
static void ui_proc_main_menu_label(const UIElement* element, UICommand command, int32_t encoder_step);
static void ui_proc_main_menu_to_page1(const UIElement* element, UICommand command, int32_t encoder_step);
static void ui_proc_main_menu_to_page2_right(const UIElement* element, UICommand command, int32_t encoder_step);
static void ui_proc_main_menu_to_page2_left(const UIElement* element, UICommand command, int32_t encoder_step);
static void ui_proc_main_menu_to_page3_right(const UIElement* element, UICommand command, int32_t encoder_step);
static void ui_proc_main_menu_to_page3_left(const UIElement* element, UICommand command, int32_t encoder_step);
static void ui_proc_main_menu_to_page4(const UIElement* element, UICommand command, int32_t encoder_step);
// Page 1
static void ui_proc_main_menu_brightness(const UIElement* element, UICommand command, int32_t encoder_step);
static void ui_proc_main_menu_uptime(const UIElement* element, UICommand command, int32_t encoder_step);
static void ui_proc_main_menu_eeprom_writes(const UIElement* element, UICommand command, int32_t encoder_step);
static void ui_proc_main_menu_update_fw(const UIElement* element, UICommand command, int32_t encoder_step);
// Page 2
static void ui_proc_main_menu_vusb(const UIElement* element, UICommand command, int32_t encoder_step);
static void ui_proc_main_menu_vdd(const UIElement* element, UICommand command, int32_t encoder_step);
static void ui_proc_main_menu_temp(const UIElement* element, UICommand command, int32_t encoder_step);
static void ui_proc_main_menu_calibrate(const UIElement* element, UICommand command, int32_t encoder_step);
// Page 3
static void ui_proc_main_menu_lcd_adjust_vcom(const UIElement* element, UICommand command, int32_t encoder_step);
static void ui_proc_main_menu_lcd_gamma_test(const UIElement* element, UICommand command, int32_t encoder_step);
static void ui_proc_main_menu_all_settings(const UIElement* element, UICommand command, int32_t encoder_step);
static void ui_proc_main_menu_restore_defaults(const UIElement* element, UICommand command, int32_t encoder_step);
static void ui_proc_main_menu_debug(const UIElement* element, UICommand command, int32_t encoder_step);
// Page 4
static void ui_proc_main_menu_model(const UIElement* element, UICommand command, int32_t encoder_step);
static void ui_proc_main_menu_sn(const UIElement* element, UICommand command, int32_t encoder_step);
static void ui_proc_main_menu_app_version(const UIElement* element, UICommand command, int32_t encoder_step);
static void ui_proc_main_menu_bootloader_version(const UIElement* element, UICommand command, int32_t encoder_step);
static void ui_proc_main_menu_mcu_flash(const UIElement* element, UICommand command, int32_t encoder_step);

// Page 1
static const UIElement ui_main_menu_screen_elements_page1[] = {
    // Header
    { 1,   1, 15, 16, UI_STYLE_FOCUSABLE, ui_proc_back                     },
    { 27,  6, 84, 10, UI_STYLE_NONE,      ui_proc_main_menu_label          },
    { 116, 2, 10, 15, UI_STYLE_FOCUSABLE, ui_proc_menu_page_left_inactive  },
    { 127, 6, 21, 10, UI_STYLE_NONE,      ui_proc_label_page_1of4          },
    { 149, 2, 10, 15, UI_STYLE_FOCUSABLE, ui_proc_main_menu_to_page2_right },
    // Content
    { 1, 20, 154, 11, UI_STYLE_FOCUSABLE | UI_STYLE_INPUT_CAPTURING, ui_proc_main_menu_brightness    },
    { 1, 32, 154, 11, UI_STYLE_NONE,                                 ui_proc_main_menu_uptime        },
    { 1, 44, 154, 11, UI_STYLE_NONE,                                 ui_proc_main_menu_eeprom_writes },
    { 1, 68, 154, 11, UI_STYLE_FOCUSABLE,                            ui_proc_main_menu_update_fw     },
};

static UIScreen ui_main_menu_screen_page1 = {
    ui_main_menu_screen_elements_page1,
    NULL,
    ARRAY_SIZE(ui_main_menu_screen_elements_page1),
    false,
};

// Page 2
static const UIElement ui_main_menu_screen_elements_page2[] = {
    // Header
    { 1,   1, 15, 16, UI_STYLE_FOCUSABLE, ui_proc_back                     },
    { 27,  6, 84, 10, UI_STYLE_NONE,      ui_proc_main_menu_label          },
    { 116, 2, 10, 15, UI_STYLE_FOCUSABLE, ui_proc_main_menu_to_page1       },
    { 127, 6, 21, 10, UI_STYLE_NONE,      ui_proc_label_page_2of4          },
    { 149, 2, 10, 15, UI_STYLE_FOCUSABLE, ui_proc_main_menu_to_page3_right },
    // Content
    { 1, 20, 154, 11, UI_STYLE_FOCUSABLE, ui_proc_main_menu_vusb      },
    { 1, 32, 154, 11, UI_STYLE_FOCUSABLE, ui_proc_main_menu_vdd       },
    { 1, 44, 154, 11, UI_STYLE_FOCUSABLE, ui_proc_main_menu_temp      },
    { 1, 68, 154, 11, UI_STYLE_FOCUSABLE, ui_proc_main_menu_calibrate },
};

static UIScreen ui_main_menu_screen_page2 = {
    ui_main_menu_screen_elements_page2,
    &(ui_main_menu_screen_elements_page2[4]),
    ARRAY_SIZE(ui_main_menu_screen_elements_page2),
    false,
};

// Page 3
static const UIElement ui_main_menu_screen_elements_page3[] = {
    // Header
    { 1,   1, 15, 16, UI_STYLE_FOCUSABLE, ui_proc_back                    },
    { 27,  6, 84, 10, UI_STYLE_NONE,      ui_proc_main_menu_label         },
    { 116, 2, 10, 15, UI_STYLE_FOCUSABLE, ui_proc_main_menu_to_page2_left },
    { 127, 6, 21, 10, UI_STYLE_NONE,      ui_proc_label_page_3of4         },
    { 149, 2, 10, 15, UI_STYLE_FOCUSABLE, ui_proc_main_menu_to_page4      },
    // Content
    { 1, 20, 154, 11, UI_STYLE_FOCUSABLE, ui_proc_main_menu_lcd_adjust_vcom  },
    { 1, 32, 154, 11, UI_STYLE_FOCUSABLE, ui_proc_main_menu_lcd_gamma_test   },
    { 1, 44, 154, 11, UI_STYLE_FOCUSABLE, ui_proc_main_menu_all_settings     },
    { 1, 56, 154, 11, UI_STYLE_FOCUSABLE, ui_proc_main_menu_restore_defaults },
    { 1, 68, 154, 11, UI_STYLE_FOCUSABLE, ui_proc_main_menu_debug            },
};

static UIScreen ui_main_menu_screen_page3 = {
    ui_main_menu_screen_elements_page3,
    &(ui_main_menu_screen_elements_page3[4]),
    ARRAY_SIZE(ui_main_menu_screen_elements_page3),
    false,
};

// Page 4
static const UIElement ui_main_menu_screen_elements_page4[] = {
    // Header
    { 1,   1, 15, 16, UI_STYLE_FOCUSABLE, ui_proc_back                     },
    { 27,  6, 84, 10, UI_STYLE_NONE,      ui_proc_main_menu_label          },
    { 116, 2, 10, 15, UI_STYLE_FOCUSABLE, ui_proc_main_menu_to_page3_left  },
    { 127, 6, 21, 10, UI_STYLE_NONE,      ui_proc_label_page_4of4          },
    { 149, 2, 10, 15, UI_STYLE_FOCUSABLE, ui_proc_menu_page_right_inactive },
    // Content
    { 1, 20, 154, 11, UI_STYLE_NONE, ui_proc_main_menu_model              },
    { 1, 32, 154, 11, UI_STYLE_NONE, ui_proc_main_menu_sn                 },
    { 1, 44, 154, 11, UI_STYLE_NONE, ui_proc_main_menu_app_version        },
    { 1, 56, 154, 11, UI_STYLE_NONE, ui_proc_main_menu_bootloader_version },
    { 1, 68, 154, 11, UI_STYLE_NONE, ui_proc_main_menu_mcu_flash          },
};

static UIScreen ui_main_menu_screen_page4 = {
    ui_main_menu_screen_elements_page4,
    &(ui_main_menu_screen_elements_page4[2]),
    ARRAY_SIZE(ui_main_menu_screen_elements_page4),
    false,
};


//------------------------------------------------------------------------------
// Vusb Graph Screen Layout
//------------------------------------------------------------------------------
static void ui_proc_graph_vusb(const UIElement* element, UICommand command, int32_t encoder_step);

static const UIElement ui_graph_vusb_screen_elements[] = {
    { 0, 0, 160, 80, UI_STYLE_FOCUSABLE | UI_STYLE_NOFRAME, ui_proc_graph_vusb },
};

static const GraphDefinition ui_graph_vusb_definition = {
    .min_value          = 4000,
    .max_value          = 6000,
    .update_interval_ms = ADC_MON_MEASUREMENT_INTERVAL,
    .name               = "Vusb",
    .label_min          = "4.0",
    .label_mid          = "5.0",
    .label_max          = "6.0",
};

UIScreen ui_graph_vusb_screen = {
    ui_graph_vusb_screen_elements,
    NULL,
    ARRAY_SIZE(ui_graph_vusb_screen_elements),
    false,
};


//------------------------------------------------------------------------------
// Vdd Graph Screen Layout
//------------------------------------------------------------------------------
static void ui_proc_graph_vdd(const UIElement* element, UICommand command, int32_t encoder_step);

static const UIElement ui_graph_vdd_screen_elements[] = {
    { 0, 0, 160, 80, UI_STYLE_FOCUSABLE | UI_STYLE_NOFRAME, ui_proc_graph_vdd },
};

static const GraphDefinition ui_graph_vdd_definition = {
    .min_value          = 3000,
    .max_value          = 3600,
    .update_interval_ms = ADC_MON_MEASUREMENT_INTERVAL,
    .name               = "Vdd",
    .label_min          = "3.0",
    .label_mid          = "3.3",
    .label_max          = "3.6",
};

UIScreen ui_graph_vdd_screen = {
    ui_graph_vdd_screen_elements,
    NULL,
    ARRAY_SIZE(ui_graph_vdd_screen_elements),
    false,
};


//------------------------------------------------------------------------------
// MCU Temperature Graph Screen Layout
//------------------------------------------------------------------------------
static void ui_proc_graph_temp(const UIElement* element, UICommand command, int32_t encoder_step);

static const UIElement ui_graph_temp_screen_elements[] = {
    { 0, 0, 160, 80, UI_STYLE_FOCUSABLE | UI_STYLE_NOFRAME, ui_proc_graph_temp },
};

static const GraphDefinition ui_graph_temp_definition = {
    .min_value          = 0,
    .max_value          = 800,
    .update_interval_ms = ADC_MON_MEASUREMENT_INTERVAL,
    .name               = "Temp",
    .label_min          = "  0",
    .label_mid          = " 40",
    .label_max          = " 80",
};

UIScreen ui_graph_temp_screen = {
    ui_graph_temp_screen_elements,
    NULL,
    ARRAY_SIZE(ui_graph_temp_screen_elements),
    false,
};


//------------------------------------------------------------------------------
// Mean PPB Graph Screen Layout
//------------------------------------------------------------------------------
static void ui_proc_graph_mean_ppb(const UIElement* element, UICommand command, int32_t encoder_step);

static const UIElement ui_graph_mean_ppb_screen_elements[] = {
    { 0, 0, 160, 80, UI_STYLE_FOCUSABLE | UI_STYLE_NOFRAME, ui_proc_graph_mean_ppb },
};

static const GraphDefinition ui_graph_mean_ppb_definition = {
    .min_value          = -1000,
    .max_value          = 1000,
    .update_interval_ms = 1000,
    .name               = "M PPB",
    .label_min          = "-10",
    .label_mid          = "  0",
    .label_max          = " 10",
};

UIScreen ui_graph_mean_ppb_screen = {
    ui_graph_mean_ppb_screen_elements,
    NULL,
    ARRAY_SIZE(ui_graph_mean_ppb_screen_elements),
    false,
};


//------------------------------------------------------------------------------
// Instant PPB Graph Screen Layout
//------------------------------------------------------------------------------
static void ui_proc_graph_inst_ppb(const UIElement* element, UICommand command, int32_t encoder_step);

static const UIElement ui_graph_inst_ppb_screen_elements[] = {
    { 0, 0, 160, 80, UI_STYLE_FOCUSABLE | UI_STYLE_NOFRAME, ui_proc_graph_inst_ppb },
};

static const GraphDefinition ui_graph_inst_ppb_definition = {
    .min_value          = -9000,
    .max_value          = 9000,
    .update_interval_ms = 1000,
    .name               = "I PPB",
    .label_min          = "-90",
    .label_mid          = "  0",
    .label_max          = " 90",
};

UIScreen ui_graph_inst_ppb_screen = {
    ui_graph_inst_ppb_screen_elements,
    NULL,
    ARRAY_SIZE(ui_graph_inst_ppb_screen_elements),
    false,
};


//------------------------------------------------------------------------------
// MCU Frequency Graph Screen Layout
//------------------------------------------------------------------------------
static void ui_proc_graph_freq(const UIElement* element, UICommand command, int32_t encoder_step);

static const UIElement ui_graph_freq_screen_elements[] = {
    { 0, 0, 160, 80, UI_STYLE_FOCUSABLE | UI_STYLE_NOFRAME, ui_proc_graph_freq },
};

static const GraphDefinition ui_graph_freq_definition = {
    .min_value          = -10,
    .max_value          = 10,
    .update_interval_ms = 1000,
    .name               = "Freq.",
    .label_min          = "-10",
    .label_mid          = "  0",
    .label_max          = " 10",
};

UIScreen ui_graph_freq_screen = {
    ui_graph_freq_screen_elements,
    NULL,
    ARRAY_SIZE(ui_graph_freq_screen_elements),
    false,
};


//------------------------------------------------------------------------------
// PPS Error Graph Screen Layout
//------------------------------------------------------------------------------
static void ui_proc_graph_pps_err(const UIElement* element, UICommand command, int32_t encoder_step);

static const UIElement ui_graph_pps_err_screen_elements[] = {
    { 0, 0, 160, 80, UI_STYLE_FOCUSABLE | UI_STYLE_NOFRAME, ui_proc_graph_pps_err },
};

static const GraphDefinition ui_graph_pps_err_definition = {
    .min_value          = -5,
    .max_value          = 5,
    .update_interval_ms = 1000,
    .name               = "PPS",
    .label_min          = " -5",
    .label_mid          = "  0",
    .label_max          = "  5",
};

UIScreen ui_graph_pps_err_screen = {
    ui_graph_pps_err_screen_elements,
    NULL,
    ARRAY_SIZE(ui_graph_pps_err_screen_elements),
    false,
};


//------------------------------------------------------------------------------
// PWM Correction Graph Screen Layout
//------------------------------------------------------------------------------
static void ui_proc_graph_pwm_corr(const UIElement* element, UICommand command, int32_t encoder_step);

static const UIElement ui_graph_pwm_corr_screen_elements[] = {
    { 0, 0, 160, 80, UI_STYLE_FOCUSABLE | UI_STYLE_NOFRAME, ui_proc_graph_pwm_corr },
};

static const GraphDefinition ui_graph_pwm_corr_definition = {
    .min_value          = -25,
    .max_value          = 25,
    .update_interval_ms = 1000,
    .name               = "Corr.",
    .label_min          = "-25",
    .label_mid          = "  0",
    .label_max          = " 25",
};

UIScreen ui_graph_pwm_corr_screen = {
    ui_graph_pwm_corr_screen_elements,
    NULL,
    ARRAY_SIZE(ui_graph_pwm_corr_screen_elements),
    false,
};


//------------------------------------------------------------------------------
// ADC Monitor Calibration Screen Layout
//------------------------------------------------------------------------------
// Header
static void ui_proc_calibration_label(const UIElement* element, UICommand command, int32_t encoder_step);
// Page
static void ui_proc_calibration_vref(const UIElement* element, UICommand command, int32_t encoder_step);
static void ui_proc_calibration_vusb(const UIElement* element, UICommand command, int32_t encoder_step);
static void ui_proc_calibration_t_ofs(const UIElement* element, UICommand command, int32_t encoder_step);
static void ui_proc_calibration_t_slp(const UIElement* element, UICommand command, int32_t encoder_step);
static void ui_proc_calibration_monitor(const UIElement* element, UICommand command, int32_t encoder_step);
static void ui_proc_calibration_restore_defaults(const UIElement* element, UICommand command, int32_t encoder_step);

static const UIElement ui_calibration_screen_elements[] = {
    // Header
    { 1,  1, 15, 16, UI_STYLE_FOCUSABLE, ui_proc_back              },
    { 27, 6, 84, 10, UI_STYLE_NONE,      ui_proc_calibration_label },
    // Content
    { 1,  20, 70,  11, UI_STYLE_FOCUSABLE | UI_STYLE_INPUT_CAPTURING, ui_proc_calibration_vref             },
    { 85, 20, 70,  11, UI_STYLE_FOCUSABLE | UI_STYLE_INPUT_CAPTURING, ui_proc_calibration_vusb             },
    { 1,  32, 70,  11, UI_STYLE_FOCUSABLE | UI_STYLE_INPUT_CAPTURING, ui_proc_calibration_t_ofs            },
    { 85, 32, 70,  11, UI_STYLE_FOCUSABLE | UI_STYLE_INPUT_CAPTURING, ui_proc_calibration_t_slp            },
    { 1,  50, 154, 11, UI_STYLE_NONE,                                 ui_proc_calibration_monitor          },
    { 1,  68, 154, 11, UI_STYLE_FOCUSABLE,                            ui_proc_calibration_restore_defaults },
};

UIScreen ui_calibration_screen = {
    ui_calibration_screen_elements,
    NULL,
    ARRAY_SIZE(ui_calibration_screen_elements),
    false,
};


//------------------------------------------------------------------------------
// World Map Screen Layout
//------------------------------------------------------------------------------
static void ui_proc_world_map(const UIElement* element, UICommand command, int32_t encoder_step);

static const UIElement ui_world_map_screen_elements[] = {
    { 0, 0, 160, 80, UI_STYLE_FOCUSABLE | UI_STYLE_NOFRAME, ui_proc_world_map },
};

UIScreen ui_world_map_screen = {
    ui_world_map_screen_elements,
    NULL,
    ARRAY_SIZE(ui_world_map_screen_elements),
    false,
};


//------------------------------------------------------------------------------
// Update Firmware Screen Layout
//------------------------------------------------------------------------------
static void ui_proc_update_fw_label(const UIElement* element, UICommand command, int32_t encoder_step);
static void ui_proc_update_fw_boot(const UIElement* element, UICommand command, int32_t encoder_step);
static void ui_proc_update_fw_qr(const UIElement* element, UICommand command, int32_t encoder_step);

static const UIElement ui_update_fw_screen_elements[] = {
    { 1,  1,  15, 16, UI_STYLE_FOCUSABLE, ui_proc_back            },
    { 1,  32, 77, 18, UI_STYLE_NONE,      ui_proc_update_fw_label },
    { 1,  68, 77, 11, UI_STYLE_FOCUSABLE, ui_proc_update_fw_boot  },
    { 80, 0,  80, 80, UI_STYLE_NONE,      ui_proc_update_fw_qr    },
};

UIScreen ui_update_fw_screen = {
    ui_update_fw_screen_elements,
    NULL,
    ARRAY_SIZE(ui_update_fw_screen_elements),
    false,
};


//------------------------------------------------------------------------------
// LCD VCOM Adjustment Screen Layout
//------------------------------------------------------------------------------
static void ui_proc_lcd_adjust_vcom_pattern(const UIElement* element, UICommand command, int32_t encoder_step);
static void ui_proc_lcd_adjust_vcom_back(const UIElement* element, UICommand command, int32_t encoder_step);
static void ui_proc_lcd_adjust_vcom_adjust(const UIElement* element, UICommand command, int32_t encoder_step);

static const UIElement ui_lcd_adjust_vcom_screen_elements[] = {
    { 0,  0, 160, 80, UI_STYLE_NONE,                                 ui_proc_lcd_adjust_vcom_pattern },
    { 1,  1, 7,   10, UI_STYLE_FOCUSABLE,                            ui_proc_lcd_adjust_vcom_back    },
    { 12, 1, 49,  10, UI_STYLE_FOCUSABLE | UI_STYLE_INPUT_CAPTURING, ui_proc_lcd_adjust_vcom_adjust  },
};

UIScreen ui_lcd_adjust_vcom_screen = {
    ui_lcd_adjust_vcom_screen_elements,
    NULL,
    ARRAY_SIZE(ui_lcd_adjust_vcom_screen_elements),
    false,
};


//------------------------------------------------------------------------------
// LCD Gamma Test Screen Layout
//------------------------------------------------------------------------------
static void ui_proc_lcd_gamma_test_pattern(const UIElement* element, UICommand command, int32_t encoder_step);

static const UIElement ui_lcd_gamma_test_screen_elements[] = {
    { 0, 0, 160, 80, UI_STYLE_FOCUSABLE | UI_STYLE_NOFRAME, ui_proc_lcd_gamma_test_pattern },
};

UIScreen ui_lcd_gamma_test_screen = {
    ui_lcd_gamma_test_screen_elements,
    NULL,
    ARRAY_SIZE(ui_lcd_gamma_test_screen_elements),
    false,
};


//------------------------------------------------------------------------------
// GPS Menu Screen Layout
//------------------------------------------------------------------------------
// Header
static void ui_proc_gps_label(const UIElement* element, UICommand command, int32_t encoder_step);
static void ui_proc_gps_to_page1(const UIElement* element, UICommand command, int32_t encoder_step);
static void ui_proc_gps_to_page2_right(const UIElement* element, UICommand command, int32_t encoder_step);
static void ui_proc_gps_to_page2_left(const UIElement* element, UICommand command, int32_t encoder_step);
static void ui_proc_gps_to_page3(const UIElement* element, UICommand command, int32_t encoder_step);
// Page 1
static void ui_proc_gps_latitude_dd(const UIElement* element, UICommand command, int32_t encoder_step);
static void ui_proc_gps_latitude_ddm(const UIElement* element, UICommand command, int32_t encoder_step);
static void ui_proc_gps_longitude_dd(const UIElement* element, UICommand command, int32_t encoder_step);
static void ui_proc_gps_longitude_ddm(const UIElement* element, UICommand command, int32_t encoder_step);
static void ui_proc_gps_altitude(const UIElement* element, UICommand command, int32_t encoder_step);
// Page 2
static void ui_proc_gps_locator(const UIElement* element, UICommand command, int32_t encoder_step);
static void ui_proc_gps_hdop(const UIElement* element, UICommand command, int32_t encoder_step);
static void ui_proc_gps_geoid_sep(const UIElement* element, UICommand command, int32_t encoder_step);
static void ui_proc_gps_map(const UIElement* element, UICommand command, int32_t encoder_step);
// Page 3
static void ui_proc_gps_module(const UIElement* element, UICommand command, int32_t encoder_step);
static void ui_proc_gps_baud_rate(const UIElement* element, UICommand command, int32_t encoder_step);
static void ui_proc_gps_gga_frames(const UIElement* element, UICommand command, int32_t encoder_step);
static void ui_proc_gps_errors(const UIElement* element, UICommand command, int32_t encoder_step);

// Page 1
static const UIElement ui_gps_screen_elements_page1[] = {
    // Header
    { 1,   1, 15, 16, UI_STYLE_FOCUSABLE, ui_proc_back                    },
    { 27,  6, 84, 10, UI_STYLE_NONE,      ui_proc_gps_label               },
    { 116, 2, 10, 15, UI_STYLE_FOCUSABLE, ui_proc_menu_page_left_inactive },
    { 127, 6, 21, 10, UI_STYLE_NONE,      ui_proc_label_page_1of3         },
    { 149, 2, 10, 15, UI_STYLE_FOCUSABLE, ui_proc_gps_to_page2_right      },
    // Content
    { 1, 20, 154, 11, UI_STYLE_NONE, ui_proc_gps_latitude_dd   },
    { 1, 32, 154, 11, UI_STYLE_NONE, ui_proc_gps_latitude_ddm  },
    { 1, 44, 154, 11, UI_STYLE_NONE, ui_proc_gps_longitude_dd  },
    { 1, 56, 154, 11, UI_STYLE_NONE, ui_proc_gps_longitude_ddm },
    { 1, 68, 154, 11, UI_STYLE_NONE, ui_proc_gps_altitude      },
};

static UIScreen ui_gps_screen_page1 = {
    ui_gps_screen_elements_page1,
    NULL,
    ARRAY_SIZE(ui_gps_screen_elements_page1),
    false,
};

// Page 2
static const UIElement ui_gps_screen_elements_page2[] = {
    // Header
    { 1,   1, 15, 16, UI_STYLE_FOCUSABLE, ui_proc_back            },
    { 27,  6, 84, 10, UI_STYLE_NONE,      ui_proc_gps_label       },
    { 116, 2, 10, 15, UI_STYLE_FOCUSABLE, ui_proc_gps_to_page1    },
    { 127, 6, 21, 10, UI_STYLE_NONE,      ui_proc_label_page_2of3 },
    { 149, 2, 10, 15, UI_STYLE_FOCUSABLE, ui_proc_gps_to_page3    },
    // Content
    { 1,  20, 154, 11, UI_STYLE_NONE,      ui_proc_gps_locator   },
    { 1,  32, 154, 11, UI_STYLE_NONE,      ui_proc_gps_hdop      },
    { 1,  44, 154, 11, UI_STYLE_NONE,      ui_proc_gps_geoid_sep },
    { 1,  68, 154, 11, UI_STYLE_FOCUSABLE, ui_proc_gps_map       },
};

static UIScreen ui_gps_screen_page2 = {
    ui_gps_screen_elements_page2,
    &(ui_gps_screen_elements_page2[4]),
    ARRAY_SIZE(ui_gps_screen_elements_page2),
    false,
};

// Page 3
static const UIElement ui_gps_screen_elements_page3[] = {
    // Header
    { 1,   1, 15, 16, UI_STYLE_FOCUSABLE, ui_proc_back                     },
    { 27,  6, 84, 10, UI_STYLE_NONE,      ui_proc_gps_label                },
    { 116, 2, 10, 15, UI_STYLE_FOCUSABLE, ui_proc_gps_to_page2_left        },
    { 127, 6, 21, 10, UI_STYLE_NONE,      ui_proc_label_page_3of3          },
    { 149, 2, 10, 15, UI_STYLE_FOCUSABLE, ui_proc_menu_page_right_inactive },
    // Content
    { 1,  20, 154, 11, UI_STYLE_FOCUSABLE | UI_STYLE_INPUT_CAPTURING, ui_proc_gps_module     },
    { 1,  32, 154, 11, UI_STYLE_FOCUSABLE | UI_STYLE_INPUT_CAPTURING, ui_proc_gps_baud_rate  },
    { 1,  44, 154, 11, UI_STYLE_NONE,                                 ui_proc_gps_gga_frames },
    { 1,  56, 154, 23, UI_STYLE_FOCUSABLE,                            ui_proc_gps_errors     },
};

static UIScreen ui_gps_screen_page3 = {
    ui_gps_screen_elements_page3,
    &(ui_gps_screen_elements_page3[2]),
    ARRAY_SIZE(ui_gps_screen_elements_page3),
    false,
};


//------------------------------------------------------------------------------
// PPB Menu Screen Layout
//------------------------------------------------------------------------------
// Header
static void ui_proc_ppb_label(const UIElement* element, UICommand command, int32_t encoder_step);
static void ui_proc_ppb_to_page1(const UIElement* element, UICommand command, int32_t encoder_step);
static void ui_proc_ppb_to_page2(const UIElement* element, UICommand command, int32_t encoder_step);
// Page 1
static void ui_proc_ppb_mean(const UIElement* element, UICommand command, int32_t encoder_step);
static void ui_proc_ppb_inst(const UIElement* element, UICommand command, int32_t encoder_step);
static void ui_proc_ppb_freq(const UIElement* element, UICommand command, int32_t encoder_step);
static void ui_proc_ppb_pps_err(const UIElement* element, UICommand command, int32_t encoder_step);
static void ui_proc_ppb_pwm_corr(const UIElement* element, UICommand command, int32_t encoder_step);
// Page 2
static void ui_proc_ppb_ocxo(const UIElement* element, UICommand command, int32_t encoder_step);
static void ui_proc_ppb_warmup(const UIElement* element, UICommand command, int32_t encoder_step);
static void ui_proc_ppb_ppb_thr(const UIElement* element, UICommand command, int32_t encoder_step);
static void ui_proc_ppb_alg(const UIElement* element, UICommand command, int32_t encoder_step);
static void ui_proc_ppb_corr_fact(const UIElement* element, UICommand command, int32_t encoder_step);

// Page 1
static const UIElement ui_ppb_screen_elements_page1[] = {
    // Header
    { 1,   1, 15, 16, UI_STYLE_FOCUSABLE, ui_proc_back                    },
    { 27,  6, 84, 10, UI_STYLE_NONE,      ui_proc_ppb_label               },
    { 116, 2, 10, 15, UI_STYLE_FOCUSABLE, ui_proc_menu_page_left_inactive },
    { 127, 6, 21, 10, UI_STYLE_NONE,      ui_proc_label_page_1of2         },
    { 149, 2, 10, 15, UI_STYLE_FOCUSABLE, ui_proc_ppb_to_page2            },
    // Content
    { 1, 20, 154, 11, UI_STYLE_FOCUSABLE, ui_proc_ppb_mean     },
    { 1, 32, 154, 11, UI_STYLE_FOCUSABLE, ui_proc_ppb_inst     },
    { 1, 44, 154, 11, UI_STYLE_FOCUSABLE, ui_proc_ppb_freq     },
    { 1, 56, 154, 11, UI_STYLE_FOCUSABLE, ui_proc_ppb_pps_err  },
    { 1, 68, 154, 11, UI_STYLE_FOCUSABLE, ui_proc_ppb_pwm_corr },
};

static UIScreen ui_ppb_screen_page1 = {
    ui_ppb_screen_elements_page1,
    NULL,
    ARRAY_SIZE(ui_ppb_screen_elements_page1),
    false,
};

// Page 2
static const UIElement ui_ppb_screen_elements_page2[] = {
    // Header
    { 1,   1, 15, 16, UI_STYLE_FOCUSABLE, ui_proc_back                     },
    { 27,  6, 84, 10, UI_STYLE_NONE,      ui_proc_ppb_label                },
    { 116, 2, 10, 15, UI_STYLE_FOCUSABLE, ui_proc_ppb_to_page1             },
    { 127, 6, 21, 10, UI_STYLE_NONE,      ui_proc_label_page_2of2          },
    { 149, 2, 10, 15, UI_STYLE_FOCUSABLE, ui_proc_menu_page_right_inactive },
    // Content
    { 1, 20, 154, 11, UI_STYLE_FOCUSABLE | UI_STYLE_INPUT_CAPTURING, ui_proc_ppb_ocxo      },
    { 1, 32, 154, 11, UI_STYLE_FOCUSABLE | UI_STYLE_INPUT_CAPTURING, ui_proc_ppb_warmup    },
    { 1, 44, 154, 11, UI_STYLE_FOCUSABLE | UI_STYLE_INPUT_CAPTURING, ui_proc_ppb_ppb_thr   },
    { 1, 56, 154, 11, UI_STYLE_FOCUSABLE | UI_STYLE_INPUT_CAPTURING, ui_proc_ppb_alg       },
    { 1, 68, 154, 11, UI_STYLE_FOCUSABLE | UI_STYLE_INPUT_CAPTURING, ui_proc_ppb_corr_fact },
};

static UIScreen ui_ppb_screen_page2 = {
    ui_ppb_screen_elements_page2,
    &(ui_ppb_screen_elements_page2[2]),
    ARRAY_SIZE(ui_ppb_screen_elements_page2),
    false,
};


//------------------------------------------------------------------------------
// PPS Menu Screen Layout
//------------------------------------------------------------------------------
// Header
static void ui_proc_pps_label(const UIElement* element, UICommand command, int32_t encoder_step);
static void ui_proc_pps_to_page1(const UIElement* element, UICommand command, int32_t encoder_step);
static void ui_proc_pps_to_page2(const UIElement* element, UICommand command, int32_t encoder_step);
// Page 1
static void ui_proc_pps_shift_cyc(const UIElement* element, UICommand command, int32_t encoder_step);
static void ui_proc_pps_shift_ms(const UIElement* element, UICommand command, int32_t encoder_step);
static void ui_proc_pps_sync_cnt(const UIElement* element, UICommand command, int32_t encoder_step);
static void ui_proc_pps_force_sync(const UIElement* element, UICommand command, int32_t encoder_step);
// Page 2
static void ui_proc_pps_sync_on_ppb_lock(const UIElement* element, UICommand command, int32_t encoder_step);
static void ui_proc_pps_auto_sync(const UIElement* element, UICommand command, int32_t encoder_step);
static void ui_proc_pps_sync_delay(const UIElement* element, UICommand command, int32_t encoder_step);
static void ui_proc_pps_sync_threshold(const UIElement* element, UICommand command, int32_t encoder_step);

// Page 1
static const UIElement ui_pps_screen_elements_page1[] = {
    // Header
    { 1,   1, 15, 16, UI_STYLE_FOCUSABLE, ui_proc_back                    },
    { 27,  6, 84, 10, UI_STYLE_NONE,      ui_proc_pps_label               },
    { 116, 2, 10, 15, UI_STYLE_FOCUSABLE, ui_proc_menu_page_left_inactive },
    { 127, 6, 21, 10, UI_STYLE_NONE,      ui_proc_label_page_1of2         },
    { 149, 2, 10, 15, UI_STYLE_FOCUSABLE, ui_proc_pps_to_page2            },
    // Content
    { 1,  20, 154, 11, UI_STYLE_NONE,      ui_proc_pps_shift_cyc  },
    { 1,  32, 154, 11, UI_STYLE_NONE,      ui_proc_pps_shift_ms   },
    { 1,  44, 154, 11, UI_STYLE_NONE,      ui_proc_pps_sync_cnt   },
    { 60, 64, 95,  15, UI_STYLE_FOCUSABLE, ui_proc_pps_force_sync },
};

static UIScreen ui_pps_screen_page1 = {
    ui_pps_screen_elements_page1,
    NULL,
    ARRAY_SIZE(ui_pps_screen_elements_page1),
    false,
};

// Page 2
static const UIElement ui_pps_screen_elements_page2[] = {
    // Header
    { 1,   1, 15, 16, UI_STYLE_FOCUSABLE, ui_proc_back                     },
    { 27,  6, 84, 10, UI_STYLE_NONE,      ui_proc_pps_label                },
    { 116, 2, 10, 15, UI_STYLE_FOCUSABLE, ui_proc_pps_to_page1             },
    { 127, 6, 21, 10, UI_STYLE_NONE,      ui_proc_label_page_2of2          },
    { 149, 2, 10, 15, UI_STYLE_FOCUSABLE, ui_proc_menu_page_right_inactive },
    // Content
    { 1, 20, 154, 11, UI_STYLE_FOCUSABLE,                            ui_proc_pps_sync_on_ppb_lock },
    { 1, 32, 154, 11, UI_STYLE_FOCUSABLE,                            ui_proc_pps_auto_sync        },
    { 1, 44, 154, 11, UI_STYLE_FOCUSABLE | UI_STYLE_INPUT_CAPTURING, ui_proc_pps_sync_delay       },
    { 1, 56, 154, 11, UI_STYLE_FOCUSABLE | UI_STYLE_INPUT_CAPTURING, ui_proc_pps_sync_threshold   },
};

static UIScreen ui_pps_screen_page2 = {
    ui_pps_screen_elements_page2,
    &(ui_pps_screen_elements_page2[2]),
    ARRAY_SIZE(ui_pps_screen_elements_page2),
    false,
};


//------------------------------------------------------------------------------
// All Settings Menu Layout
//------------------------------------------------------------------------------
// Header
static void ui_proc_all_settings_label(const UIElement* element, UICommand command, int32_t encoder_step);
static void ui_proc_all_settings_to_page1(const UIElement* element, UICommand command, int32_t encoder_step);
static void ui_proc_all_settings_to_page2_right(const UIElement* element, UICommand command, int32_t encoder_step);
static void ui_proc_all_settings_to_page2_left(const UIElement* element, UICommand command, int32_t encoder_step);
static void ui_proc_all_settings_to_page3_right(const UIElement* element, UICommand command, int32_t encoder_step);
static void ui_proc_all_settings_to_page3_left(const UIElement* element, UICommand command, int32_t encoder_step);
static void ui_proc_all_settings_to_page4_right(const UIElement* element, UICommand command, int32_t encoder_step);
static void ui_proc_all_settings_to_page4_left(const UIElement* element, UICommand command, int32_t encoder_step);
static void ui_proc_all_settings_to_page5(const UIElement* element, UICommand command, int32_t encoder_step);

// Page 1
static const UIElement ui_all_settings_screen_elements_page1[] = {
    // Header
    { 1,   1, 15, 16, UI_STYLE_FOCUSABLE, ui_proc_back                        },
    { 27,  6, 84, 10, UI_STYLE_NONE,      ui_proc_all_settings_label          },
    { 116, 2, 10, 15, UI_STYLE_FOCUSABLE, ui_proc_menu_page_left_inactive     },
    { 127, 6, 21, 10, UI_STYLE_NONE,      ui_proc_label_page_1of5             },
    { 149, 2, 10, 15, UI_STYLE_FOCUSABLE, ui_proc_all_settings_to_page2_right },
    // Content
    { 1,  20, 154, 11, UI_STYLE_FOCUSABLE | UI_STYLE_INPUT_CAPTURING, ui_proc_main_menu_brightness },
    { 1,  32, 154, 11, UI_STYLE_FOCUSABLE | UI_STYLE_INPUT_CAPTURING, ui_proc_gps_module           },
    { 1,  44, 154, 11, UI_STYLE_FOCUSABLE | UI_STYLE_INPUT_CAPTURING, ui_proc_gps_baud_rate        },
    { 1,  56, 154, 11, UI_STYLE_FOCUSABLE | UI_STYLE_INPUT_CAPTURING, ui_proc_datetime             },
    { 1,  68, 154, 11, UI_STYLE_FOCUSABLE,                            ui_proc_pwm                  },
};

static UIScreen ui_all_settings_screen_page1 = {
    ui_all_settings_screen_elements_page1,
    NULL,
    ARRAY_SIZE(ui_all_settings_screen_elements_page1),
    false,
};

// Page 2
static const UIElement ui_all_settings_screen_elements_page2[] = {
    // Header
    { 1,   1, 15, 16, UI_STYLE_FOCUSABLE, ui_proc_back                        },
    { 27,  6, 84, 10, UI_STYLE_NONE,      ui_proc_all_settings_label          },
    { 116, 2, 10, 15, UI_STYLE_FOCUSABLE, ui_proc_all_settings_to_page1       },
    { 127, 6, 21, 10, UI_STYLE_NONE,      ui_proc_label_page_2of5             },
    { 149, 2, 10, 15, UI_STYLE_FOCUSABLE, ui_proc_all_settings_to_page3_right },
    // Content
    { 1,  20, 154, 11, UI_STYLE_FOCUSABLE | UI_STYLE_INPUT_CAPTURING, ui_proc_ppb_ocxo      },
    { 1,  32, 154, 11, UI_STYLE_FOCUSABLE | UI_STYLE_INPUT_CAPTURING, ui_proc_ppb_warmup    },
    { 1,  44, 154, 11, UI_STYLE_FOCUSABLE | UI_STYLE_INPUT_CAPTURING, ui_proc_ppb_ppb_thr   },
    { 1,  56, 154, 11, UI_STYLE_FOCUSABLE | UI_STYLE_INPUT_CAPTURING, ui_proc_ppb_alg       },
    { 1,  68, 154, 11, UI_STYLE_FOCUSABLE | UI_STYLE_INPUT_CAPTURING, ui_proc_ppb_corr_fact },
};

static UIScreen ui_all_settings_screen_page2 = {
    ui_all_settings_screen_elements_page2,
    &(ui_all_settings_screen_elements_page2[4]),
    ARRAY_SIZE(ui_all_settings_screen_elements_page2),
    false,
};

// Page 3
static const UIElement ui_all_settings_screen_elements_page3[] = {
    // Header
    { 1,   1, 15, 16, UI_STYLE_FOCUSABLE, ui_proc_back                        },
    { 27,  6, 84, 10, UI_STYLE_NONE,      ui_proc_all_settings_label          },
    { 116, 2, 10, 15, UI_STYLE_FOCUSABLE, ui_proc_all_settings_to_page2_left  },
    { 127, 6, 21, 10, UI_STYLE_NONE,      ui_proc_label_page_3of5             },
    { 149, 2, 10, 15, UI_STYLE_FOCUSABLE, ui_proc_all_settings_to_page4_right },
    // Content
    { 1,  20, 154, 11, UI_STYLE_FOCUSABLE,                            ui_proc_pps_sync_on_ppb_lock },
    { 1,  32, 154, 11, UI_STYLE_FOCUSABLE,                            ui_proc_pps_auto_sync        },
    { 1,  44, 154, 11, UI_STYLE_FOCUSABLE | UI_STYLE_INPUT_CAPTURING, ui_proc_pps_sync_delay       },
    { 1,  56, 154, 11, UI_STYLE_FOCUSABLE | UI_STYLE_INPUT_CAPTURING, ui_proc_pps_sync_threshold   },
};

static UIScreen ui_all_settings_screen_page3 = {
    ui_all_settings_screen_elements_page3,
    &(ui_all_settings_screen_elements_page3[4]),
    ARRAY_SIZE(ui_all_settings_screen_elements_page3),
    false,
};

// Page 4
static const UIElement ui_all_settings_screen_elements_page4[] = {
    // Header
    { 1,   1, 15, 16, UI_STYLE_FOCUSABLE, ui_proc_back                       },
    { 27,  6, 84, 10, UI_STYLE_NONE,      ui_proc_all_settings_label         },
    { 116, 2, 10, 15, UI_STYLE_FOCUSABLE, ui_proc_all_settings_to_page3_left },
    { 127, 6, 21, 10, UI_STYLE_NONE,      ui_proc_label_page_4of5            },
    { 149, 2, 10, 15, UI_STYLE_FOCUSABLE, ui_proc_all_settings_to_page5      },
    // Content
    { 1,  20, 35,  11, UI_STYLE_FOCUSABLE | UI_STYLE_INPUT_CAPTURING, ui_proc_trend_h                   },
    { 73, 20, 23,  11, UI_STYLE_FOCUSABLE | UI_STYLE_INPUT_CAPTURING, ui_proc_out1_drv_str              },
    { 97, 20, 58,  11, UI_STYLE_FOCUSABLE | UI_STYLE_INPUT_CAPTURING, ui_proc_out1_freq                 },
    { 1,  32, 35,  11, UI_STYLE_FOCUSABLE | UI_STYLE_INPUT_CAPTURING, ui_proc_trend_v                   },
    { 73, 32, 23,  11, UI_STYLE_FOCUSABLE | UI_STYLE_INPUT_CAPTURING, ui_proc_out2_drv_str              },
    { 97, 32, 58,  11, UI_STYLE_FOCUSABLE | UI_STYLE_INPUT_CAPTURING, ui_proc_out2_freq                 },
    { 1,  68, 154, 11, UI_STYLE_FOCUSABLE,                            ui_proc_main_menu_lcd_adjust_vcom },
};

static UIScreen ui_all_settings_screen_page4 = {
    ui_all_settings_screen_elements_page4,
    &(ui_all_settings_screen_elements_page4[4]),
    ARRAY_SIZE(ui_all_settings_screen_elements_page4),
    false,
};

// Page 5
static const UIElement ui_all_settings_screen_elements_page5[] = {
    // Header
    { 1,   1, 15, 16, UI_STYLE_FOCUSABLE, ui_proc_back                       },
    { 27,  6, 84, 10, UI_STYLE_NONE,      ui_proc_all_settings_label         },
    { 116, 2, 10, 15, UI_STYLE_FOCUSABLE, ui_proc_all_settings_to_page4_left },
    { 127, 6, 21, 10, UI_STYLE_NONE,      ui_proc_label_page_5of5            },
    { 149, 2, 10, 15, UI_STYLE_FOCUSABLE, ui_proc_menu_page_right_inactive   },
    // Content
    { 1,  20, 70,  11, UI_STYLE_FOCUSABLE | UI_STYLE_INPUT_CAPTURING, ui_proc_calibration_vref             },
    { 85, 20, 70,  11, UI_STYLE_FOCUSABLE | UI_STYLE_INPUT_CAPTURING, ui_proc_calibration_vusb             },
    { 1,  32, 70,  11, UI_STYLE_FOCUSABLE | UI_STYLE_INPUT_CAPTURING, ui_proc_calibration_t_ofs            },
    { 85, 32, 70,  11, UI_STYLE_FOCUSABLE | UI_STYLE_INPUT_CAPTURING, ui_proc_calibration_t_slp            },
    { 1,  50, 154, 11, UI_STYLE_NONE,                                 ui_proc_calibration_monitor          },
    { 1,  68, 154, 11, UI_STYLE_FOCUSABLE,                            ui_proc_calibration_restore_defaults },
};

static UIScreen ui_all_settings_screen_page5 = {
    ui_all_settings_screen_elements_page5,
    &(ui_all_settings_screen_elements_page5[2]),
    ARRAY_SIZE(ui_all_settings_screen_elements_page5),
    false,
};


//------------------------------------------------------------------------------
// Debug Screen Layout
//------------------------------------------------------------------------------
// Header
static void ui_proc_debug_label(const UIElement* element, UICommand command, int32_t encoder_step);
// Page
static void ui_proc_debug_perf_timer(const UIElement* element, UICommand command, int32_t encoder_step);
static void ui_proc_debug_manual_pwm(const UIElement* element, UICommand command, int32_t encoder_step);
static void ui_proc_debug_pwm_edt_1(const UIElement* element, UICommand command, int32_t encoder_step);
static void ui_proc_debug_pwm_edt_50(const UIElement* element, UICommand command, int32_t encoder_step);
static void ui_proc_debug_pwm_edt_1000(const UIElement* element, UICommand command, int32_t encoder_step);

static const UIElement ui_debug_screen_elements[] = {
    // Header
    { 1,   1,  15,  16, UI_STYLE_FOCUSABLE,                            ui_proc_back               },
    { 27,  6,  84,  10, UI_STYLE_NONE,                                 ui_proc_debug_label        },
    // Content
    { 1,   20, 154, 11, UI_STYLE_FOCUSABLE,                            ui_proc_debug_perf_timer   },
    { 1,   32, 154, 11, UI_STYLE_FOCUSABLE,                            ui_proc_debug_manual_pwm   },
    { 1,   45, 63,  10, UI_STYLE_FOCUSABLE,                            ui_proc_pwm                },
    { 71,  45, 14,  10, UI_STYLE_FOCUSABLE | UI_STYLE_INPUT_CAPTURING, ui_proc_debug_pwm_edt_1    },
    { 92,  45, 21,  10, UI_STYLE_FOCUSABLE | UI_STYLE_INPUT_CAPTURING, ui_proc_debug_pwm_edt_50   },
    { 120, 45, 35,  10, UI_STYLE_FOCUSABLE | UI_STYLE_INPUT_CAPTURING, ui_proc_debug_pwm_edt_1000 },
    { 1,   56, 154, 11, UI_STYLE_FOCUSABLE,                            ui_proc_ppb_mean           },
    { 1,   68, 154, 11, UI_STYLE_FOCUSABLE,                            ui_proc_ppb_inst           },
};

static UIScreen ui_debug_screen = {
    ui_debug_screen_elements,
    NULL,
    ARRAY_SIZE(ui_debug_screen_elements),
    false,
};


//------------------------------------------------------------------------------
// Common Elements
//------------------------------------------------------------------------------
static void ui_proc_back(const UIElement* element, UICommand command, int32_t encoder_step)
{
    ui_proc_icon_navigate_back_btn(element, command, encoder_step, 15, 16, icon_back_15x16, &ui_main_screen);
}

static void ui_proc_monitor_vusb_flex(const UIElement* element, UICommand command, int32_t encoder_step, uint16_t* ui_cache, uint16_t value_offset)
{
    if (command & UICommand_Click) {
        ui_show_screen_save_previous(&ui_graph_vusb_screen);
    }

    ui_proc_menu_readonly_custom_u16(element, command, encoder_step, "Vusb:",
        ui_cache, adc_mon_vusb_mv, value_offset, ui_format_adc_voltage_fp2i3f_u16_8char, NULL);
}

static void ui_proc_monitor_vusb(const UIElement* element, UICommand command, int32_t encoder_step, uint16_t* ui_cache)
{
    ui_proc_monitor_vusb_flex(element, command, encoder_step, ui_cache, 14);
}

static void ui_proc_monitor_vdd_flex(const UIElement* element, UICommand command, int32_t encoder_step, uint16_t* ui_cache,
    const char* label, uint16_t value_offset)
{
    if (command & UICommand_Click) {
        ui_show_screen_save_previous(&ui_graph_vdd_screen);
    }

    ui_proc_menu_readonly_custom_u16(element, command, encoder_step, label,
        ui_cache, adc_mon_vdda_mv, value_offset, ui_format_adc_voltage_fp2i3f_u16_8char, NULL);
}

static void ui_proc_monitor_vdd(const UIElement* element, UICommand command, int32_t encoder_step, uint16_t* ui_cache)
{
    ui_proc_monitor_vdd_flex(element, command, encoder_step, ui_cache, "Vdd (3.3V):", 14);
}

static void ui_proc_monitor_temp_flex(const UIElement* element, UICommand command, int32_t encoder_step, int16_t* ui_cache,
    const char* label, uint16_t value_offset)
{
    if (command & UICommand_Click) {
        ui_show_screen_save_previous(&ui_graph_temp_screen);
    }

    ui_proc_menu_readonly_custom_i16(element, command, encoder_step, label,
        ui_cache, adc_mon_temp_deci_c, value_offset, ui_format_adc_temperature_fp3i1f_i16_5char, NULL);

    if (command & UICommand_Init) {
        // Draw degree sign and "C"
        ST7735_DrawImage(element->x + (value_offset + 6) * 7, element->y + 1, 7, 10, icon_symbol_degree_7x10);
        ST7735_WriteStringNoWrap(element->x + (value_offset + 7) * 7, element->y + 1, element->height - 1, "C", Font_7x10, UI_COLOR_MENU_LABEL, UI_COLOR_BG);
    }
}

static void ui_proc_monitor_temp(const UIElement* element, UICommand command, int32_t encoder_step, int16_t* ui_cache)
{
    ui_proc_monitor_temp_flex(element, command, encoder_step, ui_cache, "MCU Temp.:", 14);
}


//------------------------------------------------------------------------------
// Main Menu
//------------------------------------------------------------------------------
static void ui_proc_main_menu(const UIElement* element, UICommand command, int32_t encoder_step)
{
    ui_proc_icon_navigation_btn(element, command, encoder_step, 14, 16, icon_menu_14x16, &ui_main_menu_screen_page1);
}


//------------------------------------------------------------------------------
// Save
//------------------------------------------------------------------------------
static void ui_save_settings_handler(UI_MsgBoxButton result)
{
    if (result == UI_MsgBoxButton_Yes) {
        // Save configuration
        if (!ee_save_config()) {
            // EEPROM write failed
            static const char* const msg[] = {
                "Cannot save",
                "configuration:",
                "EEPROM write failed",
                NULL };
            ui_msgbox(msg, UI_MsgBoxType_Error, UI_MsgBoxButton_Ok, NULL);
        }
    }
}

static void ui_proc_save(const UIElement* element, UICommand command, int32_t encoder_step)
{
    static bool ui_cache_ee_is_changed = false;

    if ((command & UICommand_Init) || (ee_is_changed != ui_cache_ee_is_changed)) {
        ui_cache_ee_is_changed = ee_is_changed;
        ST7735_DrawImage(element->x, element->y, 15, 16, ui_cache_ee_is_changed ? icon_save_15x16 : icon_save_inactive_15x16);
    }

    if ((command & UICommand_Click) && ui_cache_ee_is_changed) {
        static const char* const msg[] = {
            "Save current device",
            "configuration to",
            "EEPROM?",
            NULL };
        ui_msgbox(msg, UI_MsgBoxType_YesNo, UI_MsgBoxButton_No, ui_save_settings_handler);
    }

    ui_default_element_proc(element, command, encoder_step);
}


//------------------------------------------------------------------------------
// GPS
//------------------------------------------------------------------------------
static void ui_proc_gps(const UIElement* element, UICommand command, int32_t encoder_step)
{
    static bool    ui_cache_gps_lock_status = false;
    static uint8_t ui_cache_num_sats = 0;

    // Draw icon
    if ((command & UICommand_Init) || (gps_lock_status != ui_cache_gps_lock_status)) {
        ui_cache_gps_lock_status = gps_lock_status;
        ST7735_DrawImage(element->x, element->y, 16, 16, ui_cache_gps_lock_status ? icon_sat_lock_16x16 : icon_sat_nolock_16x16);
    }

    // Draw number of satellites
    if ((command & UICommand_Init) || (num_sats != ui_cache_num_sats)) {
        ui_cache_num_sats = num_sats;

        char s[3] = { '\0' };
        snprintf(s, ARRAY_SIZE(s), "%2u", (unsigned int)(ui_cache_num_sats > 99 ? 99 : ui_cache_num_sats));
        ST7735_WriteStringNoWrap(element->x + 16, element->y + 1, 15, s, Font_11x18, UI_COLOR_TEXT, UI_COLOR_BG);
    }

    if (command & UICommand_Click) {
        ui_show_screen(&ui_gps_screen_page1);
    }

    ui_default_element_proc(element, command, encoder_step);
}


//------------------------------------------------------------------------------
// PPB
//------------------------------------------------------------------------------
static void ui_proc_ppb(const UIElement* element, UICommand command, int32_t encoder_step)
{
    static FrequencyStability ui_cache_frequency_stability = FREQ_STABILITY_UNSTABLE;
    static int32_t            ui_cache_frequency_ppb_x100  = PPB_UNSET_VALUE;

    // Draw icon
    if ((command & UICommand_Init) || (frequency_stability != ui_cache_frequency_stability)) {
        ui_cache_frequency_stability = frequency_stability;

        switch (ui_cache_frequency_stability) {
        case FREQ_STABILITY_STABLE:
            ST7735_DrawImage(element->x, element->y, 16, 16, icon_ppb_good_16x16);
            break;
        case FREQ_STABILITY_MARGINAL:
            ST7735_DrawImage(element->x, element->y, 16, 16, icon_ppb_avg_16x16);
            break;
        case FREQ_STABILITY_UNSTABLE:
        default:
            ST7735_DrawImage(element->x, element->y, 16, 16, icon_ppb_bad_16x16);
            break;
        }
    }

    // Draw value
    if ((command & UICommand_Init) || (frequency_ppb_x100 != ui_cache_frequency_ppb_x100)) {
        ui_cache_frequency_ppb_x100 = frequency_ppb_x100;

        char s[6] = { '\0' };
        ui_format_ppb_5char(ui_cache_frequency_ppb_x100, s, ARRAY_SIZE(s));
        ST7735_WriteStringNoWrap(element->x + 16, element->y + 1, 15, s, Font_11x18, UI_COLOR_TEXT, UI_COLOR_BG);
    }

    if (command & UICommand_Click) {
        ui_show_screen(&ui_ppb_screen_page1);
    }

    ui_default_element_proc(element, command, encoder_step);
}


//------------------------------------------------------------------------------
// USB
//------------------------------------------------------------------------------
static void ui_proc_usb(const UIElement* element, UICommand command, int32_t encoder_step)
{
    static cdc_status ui_cache_cdcio_status = CDC_STATUS_NO_CONN;

    if ((command & UICommand_Init) || (cdcio_status != ui_cache_cdcio_status)) {
        ui_cache_cdcio_status = cdcio_status;

        switch (ui_cache_cdcio_status) {
        case CDC_STATUS_OK:
            ST7735_DrawImage(element->x, element->y, 16, 16, icon_usb_ok_16x16);
            break;
        case CDC_STATUS_OVERFLOW:
            ST7735_DrawImage(element->x, element->y, 16, 16, icon_usb_warn_16x16);
            break;
        case CDC_STATUS_NO_CONN:
        default:
            ST7735_DrawImage(element->x, element->y, 16, 16, icon_usb_err_16x16);
            break;
        }
    }

    if (command & UICommand_Click) {
        switch (ui_cache_cdcio_status) {
        case CDC_STATUS_OK:
            {
                static const char* const msg[] = {
                    "USB connected.",
                    NULL };
                ui_msgbox(msg, UI_MsgBoxType_Ok, UI_MsgBoxButton_Ok, NULL);
            }
            break;

        case CDC_STATUS_OVERFLOW:
            {
                static const char* const msg[] = {
                    "USB connected.",
                    "PC software is not",
                    "running.",
                    NULL };
                ui_msgbox(msg, UI_MsgBoxType_Ok, UI_MsgBoxButton_Ok, NULL);
            }
            break;

        case CDC_STATUS_NO_CONN:
        default:
            {
                static const char* const msg[] = {
                    "No USB connection.",
                    NULL };
                ui_msgbox(msg, UI_MsgBoxType_Ok, UI_MsgBoxButton_Ok, NULL);
            }
            break;
        }
    }

    ui_default_element_proc(element, command, encoder_step);
}


//------------------------------------------------------------------------------
// Date and Time
//------------------------------------------------------------------------------
static void ui_proc_datetime(const UIElement* element, UICommand command, int32_t encoder_step)
{
    static PackedDate ui_cache_gps_date = { .raw = GPS_EMPTY_DATE_TIME };
    static PackedTime ui_cache_gps_time = { .raw = GPS_EMPTY_DATE_TIME };

    if (command & UICommand_Release) {
        // Apply changes
        uint32_t new_time_offset = (uint32_t)(gps_time_offset - GPS_MIN_TIME_OFFSET);
        if (ee_storage.gps_time_offset != new_time_offset) {
            ee_storage.gps_time_offset = new_time_offset;
            ee_is_changed = true;
        }
    }

    if (!ui_is_captured(element)) {
        // Draw date
        if ((command & (UICommand_Init | UICommand_Release)) || (gps_date.raw != ui_cache_gps_date.raw)) {
            ui_cache_gps_date = gps_date;

            const char* date_str = NULL;
            char buf_str[12] = { '\0' };

            if (ui_cache_gps_date.raw != GPS_EMPTY_DATE_TIME) {
                snprintf(buf_str, ARRAY_SIZE(buf_str), "%2u %.3s %04" PRIu16,
                                                       (unsigned int)((ui_cache_gps_date.day > 99u) ? 99u : ui_cache_gps_date.day),
                                                       ui_get_month_name_3char(ui_cache_gps_date.month),
                                                       (uint16_t)((ui_cache_gps_date.year > 9999u) ? 9999u : ui_cache_gps_date.year));
                date_str = buf_str;
            } else {
                date_str = "           ";
            }

            ST7735_WriteStringNoWrap(element->x, element->y + 1, element->height - 1, date_str, Font_7x10, UI_COLOR_TEXT, UI_COLOR_BG);
        }

        // Draw time
        if ((command & (UICommand_Init | UICommand_Release)) || (gps_time.raw != ui_cache_gps_time.raw)) {
            ui_cache_gps_time = gps_time;

            const char* time_str = NULL;
            char buf_str[10] = { '\0' };

            if (ui_cache_gps_time.raw != GPS_EMPTY_DATE_TIME) {
                snprintf(buf_str, ARRAY_SIZE(buf_str), " %02u:%02u:%02u",
                                                       (unsigned int)((ui_cache_gps_time.hours > 99u) ? 99u : ui_cache_gps_time.hours),
                                                       (unsigned int)((ui_cache_gps_time.minutes > 99u) ? 99u : ui_cache_gps_time.minutes),
                                                       (unsigned int)((ui_cache_gps_time.seconds > 99u) ? 99u : ui_cache_gps_time.seconds));
                time_str = buf_str;
            } else {
                time_str = " --:--:--";
            }

            ST7735_WriteStringNoWrap(element->x + 11 * 7, element->y + 1, element->height - 1, time_str, Font_7x10, UI_COLOR_TEXT, UI_COLOR_BG);
        }
    }

    // Time offset edit
    {
        if (command & (UICommand_Capture | UICommand_RestoreCapture)) {
            // Draw label and erase the remaining element area
            ST7735_WriteStringNoWrap(element->x, element->y + 1, element->height - 1, "Time Offset: ", Font_7x10, UI_COLOR_TEXT, UI_COLOR_BG);
            ST7735_FillRectangle(element->x + 13 * 7, element->y + 1, 7*7, element->height, UI_COLOR_BG);
        }

        if (command & UICommand_EncoderStep) {
            // Modify setting
            ui_change_setting_i8(&gps_time_offset, encoder_step, GPS_MIN_TIME_OFFSET, GPS_MAX_TIME_OFFSET, false);
        }

        if (command & (UICommand_Capture | UICommand_RestoreCapture | UICommand_EncoderStep)) {
            // Draw value
            char s[5] = { '\0' };
            snprintf(s, ARRAY_SIZE(s), "%3d", (int)gps_time_offset);
            ST7735_WriteStringNoWrap(element->x + 13 * 7, element->y + 1, element->height - 1, s, Font_7x10, UI_COLOR_TEXT, UI_COLOR_BG);
        }
    }

    ui_default_element_proc(element, command, encoder_step);
}


//------------------------------------------------------------------------------
// PPS Indicator and Spinner
//------------------------------------------------------------------------------
static void ui_proc_pps(const UIElement* element, UICommand command, int32_t encoder_step)
{
    static uint32_t ui_spinner_last_update = 0;
    static uint8_t  ui_spinner_frame       = 0;
    static bool     ui_cache_pps_active    = false;

    if (command & UICommand_Init) {
        timer_reset(&ui_spinner_last_update);
        ui_spinner_frame       = 0;
    }

    // Draw spinner
    if (timer_is_elapsed(&ui_spinner_last_update, 125, false)) {
        ST7735_DrawImage(element->x + 9, element->y + 1, 7, 7, icon_spinner_12st_7x7[ui_spinner_frame]);

        if (++ui_spinner_frame > 11) {
            ui_spinner_frame = 0;
        }
    }

    // Draw PPS
    bool pps_active = (HAL_GPIO_ReadPin(PPS_GPIO_Port, PPS_Pin) == GPIO_PIN_SET);
    if ((command & UICommand_Init) || (pps_active != ui_cache_pps_active)) {
        ui_cache_pps_active = pps_active;

        uint16_t color = pps_active ? UI_COLOR_PPS_INDICATOR : UI_COLOR_BG;
        ST7735_FillRectangle(element->x + 1, element->y + 1, 7, 7, color);
    }

    if (command & UICommand_Click) {
        ui_show_screen(&ui_pps_screen_page1);
    }

    ui_default_element_proc(element, command, encoder_step);
}


//------------------------------------------------------------------------------
// Status and Warmup Countdown
//------------------------------------------------------------------------------
static void ui_proc_status(const UIElement* element, UICommand command, int32_t encoder_step)
{
    static uint32_t ui_cache_warmup_remaining_sec = UINT16_MAX;
    static bool     ui_cache_status_error         = false;
    static bool     ui_cache_status_warning       = false;

    bool draw_icon = false;
    bool draw_timer = false;
    if (command & UICommand_Init) {
        draw_icon  = true;
        draw_timer = true;
    }

    bool status_error = (pll_status != PllStatus_Ok);
    bool status_warning = (adc_mon_status != AdcMonStatus_Ok);

    if ((status_error != ui_cache_status_error) || (status_warning != ui_cache_status_warning)) {
        ui_cache_status_error   = status_error;
        ui_cache_status_warning = status_warning;
        draw_icon               = true;
    }

    if (ui_cache_warmup_remaining_sec > 0) {
        if (frequency_adjustment_allowed()) {
            ui_cache_warmup_remaining_sec = 0;
            draw_icon  = true;
            draw_timer = true;
        } else {
            uint32_t now_sec = (HAL_GetTick() / 1000);
            uint32_t remaining = ee_storage.warmup_time_seconds > now_sec
                ? ee_storage.warmup_time_seconds - now_sec
                : ui_cache_warmup_remaining_sec;
            draw_timer |= (remaining != ui_cache_warmup_remaining_sec);
            ui_cache_warmup_remaining_sec = remaining;
        }
    }

    // Draw icon
    if (draw_icon) {
        if (ui_cache_warmup_remaining_sec > 0) {
            if (ui_cache_status_error) {
                ST7735_DrawImage(element->x + 1, element->y, 15, 12, icon_status_err_warmup_15x12);
            } else if (ui_cache_status_warning) {
                ST7735_DrawImage(element->x + 1, element->y, 15, 12, icon_status_warn_warmup_15x12);
            } else {
                ST7735_DrawImage(element->x + 1, element->y, 15, 12, icon_status_ok_warmup_15x12);
            }
        } else {
            if (ui_cache_status_error) {
                ST7735_DrawImage(element->x + 1, element->y, 15, 12, icon_status_err_15x12);
            } else if (ui_cache_status_warning) {
                ST7735_DrawImage(element->x + 1, element->y, 15, 12, icon_status_warn_15x12);
            } else {
                ST7735_DrawImage(element->x + 1, element->y, 15, 12, icon_status_ok_15x12);
            }
        }
    }

    // Draw countdown timer
    if (draw_timer) {
        if (ui_cache_warmup_remaining_sec > 0) {
            int16_t timer = ui_cache_warmup_remaining_sec;
            if (timer > 999) {
                timer = 999;
            }

            uint8_t digit1 = timer / 100;
            uint8_t digit2 = (timer / 10) % 10;
            uint8_t digit3 = timer % 10;

            // Draw digits
            if (digit1 > 0) {
                ST7735_DrawImage(element->x, element->y + 13, 5, 7, icon_digits_0_9_5x7[digit1]);
            } else {
                ST7735_FillRectangle(element->x, element->y + 13, 5, 7, UI_COLOR_BG);
            }

            if (digit1 > 0 || digit2 > 0) {
                ST7735_DrawImage(element->x + 5 + 1, element->y + 13, 5, 7, icon_digits_0_9_5x7[digit2]);
            } else {
                ST7735_FillRectangle(element->x + 5 + 1, element->y + 13, 5, 7, UI_COLOR_BG);
            }

            ST7735_DrawImage(element->x + 2 * (5 + 1), element->y + 13, 5, 7, icon_digits_0_9_5x7[digit3]);
        } else {
            ST7735_FillRectangle(element->x, element->y + 13, 5 + 1 + 5 + 1 + 5, 7, UI_COLOR_BG);
        }
    }

    // Show status
    if (command & UICommand_Click) {
        ui_show_screen(&ui_device_status_screen);
    }

    ui_default_element_proc(element, command, encoder_step);
}


//------------------------------------------------------------------------------
// Outputs
//------------------------------------------------------------------------------
static const char* ui_drive_strength_to_string(uint8_t drive_strength)
{
    switch (drive_strength) {
    case SI5351_DRIVE_STRENGTH_2MA:
        return "2mA";

    case SI5351_DRIVE_STRENGTH_4MA:
        return "4mA";

    case SI5351_DRIVE_STRENGTH_6MA:
        return "6mA";

    default:
    case SI5351_DRIVE_STRENGTH_8MA:
        return "8mA";
    }
}

static void ui_proc_out_drv_str(const UIElement* element, UICommand command, int32_t encoder_step,
    uint8_t out, const OutFreqConfig *pll_preset, uint8_t *ui_edit_drive_strength, uint8_t *ee_drive_strength)
{
    if (command & UICommand_Release) {
        // Apply changes and configure PLL
        if (*ee_drive_strength != *ui_edit_drive_strength) {
            *ee_drive_strength = *ui_edit_drive_strength;
            ee_is_changed = true;

            pll_configure_output(out, pll_preset, *ee_drive_strength);
        }
    }

    // Drive strength display
    if (!ui_is_captured(element)) {
        // Draw icon and output number
        if ((command & (UICommand_Init | UICommand_Release))) {
            // Draw icon
            const uint16_t *icon = NULL;
            switch (*ee_drive_strength) {
            case SI5351_DRIVE_STRENGTH_2MA:
                icon = icon_out_2ma_7x10;
                break;

            case SI5351_DRIVE_STRENGTH_4MA:
                icon = icon_out_4ma_7x10;
                break;

            case SI5351_DRIVE_STRENGTH_6MA:
                icon = icon_out_6ma_7x10;
                break;

            default:
            case SI5351_DRIVE_STRENGTH_8MA:
                icon = icon_out_8ma_7x10;
                break;
            }

            ST7735_DrawImage(element->x, element->y, 7, 10, icon);

            // Draw output number label
            char s[5] = { '\0' };
            snprintf(s, ARRAY_SIZE(s), "%u:", (unsigned int)out);
            ST7735_WriteStringNoWrap(element->x + 7, element->y + 1, element->height - 1, s, Font_7x10, UI_COLOR_OUT_LABEL, UI_COLOR_BG);
        }
    }

    // Drive strength edit
    {
        if (command & UICommand_Capture) {
            *ui_edit_drive_strength = *ee_drive_strength;
        }

        if (command & UICommand_EncoderStep) {
            // Modify setting
            ui_change_setting_u8(ui_edit_drive_strength, encoder_step, 0, SI5351_DRIVE_STRENGTH_8MA, false);
        }

        if (command & (UICommand_Capture | UICommand_RestoreCapture | UICommand_EncoderStep)) {
            // Draw value
            const char* s = ui_drive_strength_to_string(*ui_edit_drive_strength);
            ST7735_WriteStringNoWrap(element->x, element->y + 1, element->height - 1, s, Font_7x10, UI_COLOR_OUT_LABEL, UI_COLOR_BG);
        }
    }

    ui_default_element_proc(element, command, encoder_step);
}

static void ui_proc_out_freq(const UIElement* element, UICommand command, int32_t encoder_step,
    uint8_t out, const OutFreqConfig *pll_presets, uint16_t preset_count, uint16_t *ui_edit_preset, uint16_t *ee_preset, uint8_t drive_strength)
{
    const OutFreqConfig *preset_to_draw = NULL;

    if (command & UICommand_Release) {
        // Apply changes and configure PLL
        if (*ee_preset != *ui_edit_preset) {
            *ee_preset = *ui_edit_preset;
            ee_is_changed = true;

            pll_configure_output(out, &(pll_presets[*ee_preset]), drive_strength);
        }
    }

    if (command & UICommand_Init) {
        // Draw value
        if (!ui_is_captured(element)) {
            preset_to_draw = &(pll_presets[*ee_preset]);
        } else {
            preset_to_draw = &(pll_presets[*ui_edit_preset]);
        }
    }

    // Preset selection
    {
        if (command & UICommand_Capture) {
            *ui_edit_preset = *ee_preset;
        }

        if (command & UICommand_EncoderStep) {
            // Modify setting
            ui_change_setting_u16(ui_edit_preset, encoder_step, 0, preset_count - 1u, true);

            // Draw new value
            preset_to_draw = &(pll_presets[*ui_edit_preset]);
        }
    }

    // Draw preset
    if (preset_to_draw) {
        uint16_t color = preset_to_draw->direct_xo
            ? UI_COLOR_OUT_DIRECT
            : preset_to_draw->out_div == 0 ? UI_COLOR_OUT_OFF : UI_COLOR_TEXT;

        ST7735_WriteStringNoWrap(element->x, element->y + 1, element->height - 1, preset_to_draw->label, Font_7x10, color, UI_COLOR_BG);
    }

    ui_default_element_proc(element, command, encoder_step);
}

static void ui_proc_out1_drv_str(const UIElement* element, UICommand command, int32_t encoder_step)
{
    static uint8_t ui_edit_pll_out1_drive_strength = SI5351_DRIVE_STRENGTH_2MA;
    ui_proc_out_drv_str(element, command, encoder_step, 1, &(pll_out1_presets[ee_storage.pll_out1_preset]),
        &ui_edit_pll_out1_drive_strength, &(ee_storage.pll_out1_drive_strength));
}

static void ui_proc_out1_freq(const UIElement* element, UICommand command, int32_t encoder_step)
{
    static uint16_t ui_edit_pll_out1_preset = 0;
    ui_proc_out_freq(element, command, encoder_step, 1, pll_out1_presets, pll_out1_preset_count, &ui_edit_pll_out1_preset,
        &(ee_storage.pll_out1_preset), ee_storage.pll_out1_drive_strength);
}

static void ui_proc_out2_drv_str(const UIElement* element, UICommand command, int32_t encoder_step)
{
    static uint8_t ui_edit_pll_out2_drive_strength = SI5351_DRIVE_STRENGTH_2MA;
    ui_proc_out_drv_str(element, command, encoder_step, 2, &(pll_out2_presets[ee_storage.pll_out2_preset]),
        &ui_edit_pll_out2_drive_strength, &(ee_storage.pll_out2_drive_strength));
}

static void ui_proc_out2_freq(const UIElement* element, UICommand command, int32_t encoder_step)
{
    static uint16_t ui_edit_pll_out2_preset = 0;
    ui_proc_out_freq(element, command, encoder_step, 2, pll_out2_presets, pll_out2_preset_count, &ui_edit_pll_out2_preset,
        &(ee_storage.pll_out2_preset), ee_storage.pll_out2_drive_strength);
}


//------------------------------------------------------------------------------
// PWM
//------------------------------------------------------------------------------
static void ui_proc_pwm(const UIElement* element, UICommand command, int32_t encoder_step)
{
    static uint16_t ui_cache_pwm = 0;

    // Draw label
    ui_draw_static_label(element, command, "PWM:", UI_COLOR_TEXT);

    // Draw value
    uint16_t pwm = TIM1->CCR2;
    if ((command & UICommand_Init) || (pwm != ui_cache_pwm)) {
        ui_cache_pwm = pwm;

        char s[6] = { '\0' };
        snprintf(s, ARRAY_SIZE(s), "%5" PRIu16, pwm);
        ST7735_WriteStringNoWrap(element->x + 4 * 7, element->y + 1, element->height - 1, s, Font_7x10, UI_COLOR_TEXT, UI_COLOR_BG);
    }

    if (command & UICommand_Click) {
        if (ee_storage.pwm != pwm) {
            ee_storage.pwm = pwm;
            ee_is_changed = true;
        }

        static const char* const msg[] = {
            "The PWM value has",
            "been set.",
            NULL };
        ui_msgbox(msg, UI_MsgBoxType_Ok, UI_MsgBoxButton_Ok, NULL);
    }

    ui_default_element_proc(element, command, encoder_step);
}


//------------------------------------------------------------------------------
// Trend
//------------------------------------------------------------------------------
void ui_trend_init(void)
{
    ui_trend_active_h_scale = (ee_storage.trend_h_scale == UI_Trend_HScale_Auto)
        ? UI_Trend_HScale_2min
        : (UI_Trend_HScale) ee_storage.trend_h_scale;
    ui_trend_active_v_scale = (ee_storage.trend_v_scale == UI_Trend_VScale_Auto)
        ? UI_Trend_VScale_2ppb
        : (UI_Trend_VScale) ee_storage.trend_v_scale;

    memset(ui_trend_data, TREND_ENCODED_UNSET_VALUE, UI_TREND_BUFFER_SIZE);
    timer_reset(&ui_trend_last_update);
}

static void ui_trend_add_value(uint32_t ppb)
{
    ui_trend_data[ui_trend_data_end_idx++] = encode_trend8_t(ppb);
    if (ui_trend_data_end_idx >= UI_TREND_BUFFER_SIZE) {
        ui_trend_data_end_idx = 0;
    }

    if (ui_trend_data_size < UI_TREND_BUFFER_SIZE) {
        ++ui_trend_data_size;
    }
}

void ui_trend_run(void)
{
    if (!timer_is_elapsed(&ui_trend_last_update, UI_TREND_UPDATE_PERIOD_MS, true)) {
        return;
    }

    // Add new values
    uint32_t trend_ppb = TREND_UNSET_VALUE;
    if (is_ppb_current) {
        int32_t ppb = frequency_ppb_x100;
        if (ppb != PPB_UNSET_VALUE) {
            trend_ppb = ABS_U32(ppb);
        }
    }
    ui_trend_add_value(trend_ppb);
    ui_trend_sample_added = true;

    // Adjust H scale
    if (ee_storage.trend_h_scale == UI_Trend_HScale_Auto) {
        while ((ui_trend_data_size > ui_trend_h_scales[ui_trend_active_h_scale].samples_per_grid) && (ui_trend_active_h_scale < UI_Trend_HScale_Max)) {
            ++ui_trend_active_h_scale;
        }
        while ((ui_trend_active_h_scale > UI_Trend_HScale_2min) && (ui_trend_data_size <= ui_trend_h_scales[ui_trend_active_h_scale - 1].samples_per_grid)) {
            --ui_trend_active_h_scale;
        }
    } else {
        ui_trend_active_h_scale = ee_storage.trend_h_scale;
    }
}

static void ui_proc_edit_trend_param(const UIElement* element, UICommand command, int32_t encoder_step,
    const char* label, uint8_t* ui_cache, uint8_t* ui_edit, uint8_t value_to_display, uint8_t *ee_setting, uint8_t max_value, const char* (*value_to_string)(uint8_t))
{
    const uint8_t *value_to_draw = NULL;
    bool is_captured = ui_is_captured(element);

    if (command & UICommand_Release) {
        // Apply changes
        if (*ee_setting != *ui_edit) {
            *ee_setting = *ui_edit;
            ee_is_changed = true;
        }
    }

    if (command & UICommand_Init) {
        // Draw label
        ST7735_FillRectangle(element->x, element->y, element->width, 1, UI_COLOR_TREND_BG);
        ST7735_WriteStringNoWrap(element->x, element->y + 1, element->height - 1, label, Font_7x10, UI_COLOR_TREND_BAR, UI_COLOR_TREND_BG);

        // Draw value
        if (!is_captured) {
            value_to_draw = &value_to_display;
        } else {
            value_to_draw = ui_edit;
        }
    } else if (!is_captured && (value_to_display != *ui_cache)) {
        value_to_draw = &value_to_display;
    }

    // Value edit
    {
        if (command & UICommand_Capture) {
            *ui_edit = *ee_setting;
            value_to_draw = ui_edit;
        }

        if (command & UICommand_EncoderStep) {
            // Modify setting
            ui_change_setting_u8(ui_edit, encoder_step, 0, max_value, false);

            // Draw new value
            value_to_draw = ui_edit;
        }
    }

    // Draw value
    if (value_to_draw) {
        *ui_cache = *value_to_draw;
        ST7735_WriteStringNoWrap(element->x + 2 * 7, element->y + 1, element->height - 1,
            value_to_string(*ui_cache), Font_7x10, UI_COLOR_TREND_BAR, UI_COLOR_TREND_BG);
    }

    ui_default_element_proc(element, command, encoder_step);
}

static const char* ui_trend_h_scale_to_string(uint8_t h_scale)
{
    switch (h_scale) {
    case UI_Trend_HScale_Auto:
        return "AUT";

    case UI_Trend_HScale_2min:
        return "2m ";

    case UI_Trend_HScale_5min:
        return "5m ";

    case UI_Trend_HScale_10min:
        return "10m";

    case UI_Trend_HScale_20min:
        return "20m";

    case UI_Trend_HScale_40min:
        return "40m";

    case UI_Trend_HScale_1h:
        return "1h ";

    default:
    case UI_Trend_HScale_2h:
        return "2h ";
    }
}

static const char* ui_trend_v_scale_to_string(uint8_t v_scale)
{
    switch (v_scale) {
    case UI_Trend_VScale_Auto:
        return "AUT";

    case UI_Trend_VScale_2ppb:
        return "2  ";

    case UI_Trend_VScale_5ppb:
        return "5  ";

    case UI_Trend_VScale_10ppb:
        return "10 ";

    case UI_Trend_VScale_20ppb:
        return "20 ";

    case UI_Trend_VScale_50ppb:
        return "50 ";

    case UI_Trend_VScale_100ppb:
        return "100";

    case UI_Trend_VScale_200ppb:
        return "200";

    case UI_Trend_VScale_500ppb:
        return "500";

    default:
    case UI_Trend_VScale_1000ppb:
        return "1K ";
    }
}

static void ui_proc_trend_h(const UIElement* element, UICommand command, int32_t encoder_step)
{
    static uint8_t ui_cache_trend_h_scale = UI_Trend_HScale_Auto;
    static uint8_t ui_edit_trend_h_scale  = UI_Trend_HScale_Auto;
    ui_proc_edit_trend_param(element, command, encoder_step, "H:",
        &ui_cache_trend_h_scale, &ui_edit_trend_h_scale, ui_trend_active_h_scale, &ee_storage.trend_h_scale,
        UI_Trend_HScale_Max, ui_trend_h_scale_to_string);
}

static void ui_proc_trend_v(const UIElement* element, UICommand command, int32_t encoder_step)
{
    static uint8_t ui_cache_trend_v_scale = UI_Trend_VScale_Auto;
    static uint8_t ui_edit_trend_v_scale  = UI_Trend_VScale_Auto;
    ui_proc_edit_trend_param(element, command, encoder_step, "V:",
        &ui_cache_trend_v_scale, &ui_edit_trend_v_scale, ui_trend_active_v_scale, &ee_storage.trend_v_scale,
        UI_Trend_VScale_Max, ui_trend_v_scale_to_string);
}

static void ui_trend_draw_timemarks(const UIElement* element)
{
    TrendHScale scale = ui_trend_h_scales[ui_trend_active_h_scale];
    int32_t     max_x = (element->x + element->width - 1);
    int32_t     min_x = max_x - scale.bars_per_grid; // Points to the bar just to the left of the leftmost bar

    // Clear old marks
    ST7735_FillRectangle(element->x, element->y, element->width, element->height, UI_COLOR_BG);

    // Draw minor marks
    uint16_t y    = element->y + 1;
    int32_t  step = scale.minor_tick_step;
    for (int32_t i = max_x; i >= min_x; i -= step) {
        uint16_t x = (uint16_t)((i == min_x) ? i + 1 : i);
        ST7735_DrawPixel(x, y, UI_COLOR_TREND_MINOR_MARKS);
    }

    // Draw major marks
    y    = element->y;
    step = scale.major_tick_step;
    for (int32_t i = max_x; i >= min_x; i -= step) {
        uint16_t x = (uint16_t)((i == min_x) ? i + 1 : i);
        ST7735_FillRectangle(x, y, 1, 2, UI_COLOR_TREND_MAJOR_MARKS);
    }
}

static void ui_proc_trend_timemarks(const UIElement* element, UICommand command, int32_t encoder_step)
{
    static uint8_t ui_cache_trend_active_h_scale = UI_Trend_HScale_Auto;

    // Draw time marks
    if ((command & UICommand_Init) || (ui_trend_active_h_scale != ui_cache_trend_active_h_scale)) {
        ui_cache_trend_active_h_scale = ui_trend_active_h_scale;
        ui_trend_draw_timemarks(element);
    }

    ui_default_element_proc(element, command, encoder_step);
}

static inline void ui_trend_frm_buf_fill(uint32_t bar, uint32_t bar_height, uint16_t color_bg, uint16_t color_bar)
{
    if (bar_height > UI_TREND_HEIGHT) {
        bar_height = UI_TREND_HEIGHT;
    }

    uint32_t idx       = bar;
    uint32_t bg_height = UI_TREND_HEIGHT - bar_height;
    uint32_t y         = 0;

    // Fill background
    for (; y < bg_height; ++y) {
        ui_trend_frame_buffer[idx] = color_bg;
        idx += UI_TREND_FRAME_BUFFER_NUM_BARS;
    }

    // Fill bar
    for (; y < UI_TREND_HEIGHT; ++y) {
        ui_trend_frame_buffer[idx] = color_bar;
        idx += UI_TREND_FRAME_BUFFER_NUM_BARS;
    }
}

static void ui_trend_frm_buf_draw_bar(uint32_t bar, uint32_t v_scale, uint32_t value)
{
    // Draw NODATA sample
    if ((v_scale == 0) || (value == TREND_UNSET_VALUE)) {
        ui_trend_frm_buf_fill(bar, 0, ST7735_CLR2MEM(UI_COLOR_TREND_NODATA), 0);
        return;
    }

    // Clamp value to vertical scale maximum
    if (value > v_scale) {
        value = v_scale;
    }

    // Calculate bar height in pixels
    uint32_t bar_height = (value * (uint32_t)UI_TREND_HEIGHT) / v_scale;

    // Ensure non-zero valid sample is rendered with at least 1 pixel
    if (value > 0 && bar_height == 0) {
        bar_height = 1;
    }

    ui_trend_frm_buf_fill(bar, bar_height, ST7735_CLR2MEM(UI_COLOR_TREND_BG), ST7735_CLR2MEM(UI_COLOR_TREND_BAR));
}

static void ui_trend_draw_graph(const UIElement* element)
{
    TrendHScale h_scale = ui_trend_h_scales[ui_trend_active_h_scale];
    uint32_t    v_scale = ui_trend_v_scales[ui_trend_active_v_scale];

    uint16_t total_bars      = h_scale.bars_per_grid;
    uint16_t samples_per_bar = h_scale.samples_per_bar;

    // Determine sample count for the newest "in-progress" bar
    uint16_t samples_in_newest_bar = ui_trend_data_end_idx % samples_per_bar;
    if (samples_in_newest_bar == 0) {
        samples_in_newest_bar = samples_per_bar;
    }

    uint32_t scroll_offset = ui_trend_scroll_offset;
    if (scroll_offset >= UI_TREND_BUFFER_SIZE) {
        // Incorrect offset
        return;
    }

    // Index of the most recent sample in the ring buffer
    int32_t buf_idx = (int32_t)ui_trend_data_end_idx - (int32_t)scroll_offset - 1;
    if (buf_idx < 0) {
        buf_idx += UI_TREND_BUFFER_SIZE;
    }

    // Start at the rightmost screen column for the newest bar
    uint16_t x = (element->x + element->width - 1);

    uint32_t max_val       = TREND_UNSET_VALUE;
    uint32_t frame_buf_bar = UI_TREND_FRAME_BUFFER_NUM_BARS - 1;

    for (uint16_t bar = 0; bar < total_bars; ++bar) {
        // The newest bar may be partial, older bars always span full samples_per_bar
        uint16_t count = (bar == 0) ? samples_in_newest_bar : samples_per_bar;
        trend8_t bar_val = TREND_ENCODED_UNSET_VALUE;

        // Traverse samples backward and find the maximum value
        for (uint16_t i = 0; i < count; ++i) {
            trend8_t val = ui_trend_data[buf_idx];

            if ((val != TREND_ENCODED_UNSET_VALUE) && ((bar_val == TREND_ENCODED_UNSET_VALUE) || (val > bar_val))) {
                bar_val = val;
            }

            // Move pointer backward in ring buffer with wrap-around
            buf_idx = (buf_idx == 0) ? (UI_TREND_BUFFER_SIZE - 1) : (buf_idx - 1);
        }

        // Draw the bar column at screen coordinate x
        uint32_t decoded_val = decode_trend8_t(bar_val);
        ui_trend_frm_buf_draw_bar(frame_buf_bar, v_scale, decoded_val);

        // Update 'max_val' for dynamic V-scale adjustment
        if ((decoded_val != TREND_UNSET_VALUE) && ((max_val == TREND_UNSET_VALUE) || (decoded_val > max_val))) {
            max_val = decoded_val;
        }

        // Move to the previous column on the left
        if (frame_buf_bar == 0) {
            frame_buf_bar = UI_TREND_FRAME_BUFFER_NUM_BARS - 1;

            // Draw frame buffer
            ST7735_DrawImage(x, element->y, UI_TREND_FRAME_BUFFER_NUM_BARS, UI_TREND_HEIGHT, ui_trend_frame_buffer);
        } else {
            --frame_buf_bar;
        }
        --x;
    }

    // Adjust V scale
    if (ee_storage.trend_v_scale == UI_Trend_VScale_Auto) {
        if (max_val == TREND_UNSET_VALUE) {
            ui_trend_active_v_scale = UI_Trend_VScale_2ppb;
        } else {
            while ((max_val > v_scale) && (ui_trend_active_v_scale < UI_Trend_VScale_Max)) {
                ++ui_trend_active_v_scale;
            }
            while ((ui_trend_active_v_scale > UI_Trend_VScale_2ppb) && (max_val <= ui_trend_v_scales[ui_trend_active_v_scale - 1])) {
                --ui_trend_active_v_scale;
            }
        }
    } else {
        ui_trend_active_v_scale = ee_storage.trend_v_scale;
    }
}

static void ui_trend_coerce_scroll_offset(void)
{
    TrendHScale scale      = ui_trend_h_scales[ui_trend_active_h_scale];
    uint32_t    max_offset = UI_TREND_BUFFER_SIZE - scale.samples_per_grid;

    if (ui_trend_scroll_offset > max_offset) {
        ui_trend_scroll_offset = max_offset;
    } else {
        uint32_t step          = scale.samples_per_bar;
        ui_trend_scroll_offset = (ui_trend_scroll_offset / step) * step;
    }
}

static void ui_proc_trend_graph(const UIElement* element, UICommand command, int32_t encoder_step)
{
    static uint8_t ui_cache_trend_active_h_scale = UI_Trend_HScale_Auto;
    static uint8_t ui_cache_trend_active_v_scale = UI_Trend_VScale_Auto;
    static uint8_t ui_cache_trend_scroll_offset  = 0;

    // Clear unused space on the left
    if (ui_trend_active_h_scale != ui_cache_trend_active_h_scale) {
        TrendHScale h_scale = ui_trend_h_scales[ui_trend_active_h_scale];
        if (element->width > h_scale.bars_per_grid) {
            uint16_t width = element->width - h_scale.bars_per_grid;
            ST7735_FillRectangle(element->x, element->y, width, element->height, UI_COLOR_BG);
        }
    }

    // Update trend graph
    if ((command & UICommand_Init) || ui_trend_sample_added ||
        (ui_trend_active_h_scale != ui_cache_trend_active_h_scale) ||
        (ui_trend_active_v_scale != ui_cache_trend_active_v_scale) ||
        (ui_trend_scroll_offset != ui_cache_trend_scroll_offset))
    {
        ui_trend_coerce_scroll_offset();

        ui_trend_sample_added         = false;
        ui_cache_trend_active_h_scale = ui_trend_active_h_scale;
        ui_cache_trend_active_v_scale = ui_trend_active_v_scale;
        ui_cache_trend_scroll_offset  = ui_trend_scroll_offset;

        ui_trend_draw_graph(element);
    }

    ui_default_element_proc(element, command, encoder_step);
}

static void ui_trend_draw_scroll(const UIElement* element)
{
    TrendHScale scale      = ui_trend_h_scales[ui_trend_active_h_scale];
    uint32_t    max_offset = UI_TREND_BUFFER_SIZE - scale.samples_per_grid;

    // Clamp offset to prevent drawing out of bounds
    uint32_t offset = ui_trend_scroll_offset;
    if (offset > max_offset) {
        offset = max_offset;
    }

    // Do not draw slider if offset is 0
    if (offset == 0) {
        ST7735_FillRectangle(element->x, element->y, element->width, element->height, UI_COLOR_BG);
        return;
    }

    // Calculate slider width (proportional to visible data)
    uint16_t slider_w = (element->width * scale.samples_per_grid) / UI_TREND_BUFFER_SIZE;

    // Ensure minimum slider width of 3 pixels
    if (slider_w < 3) {
        slider_w = 3;
    }

    // Calculate slider X coordinate.
    uint32_t move_area = element->width - slider_w;
    uint16_t slider_x  = element->x + ((max_offset - offset) * move_area) / max_offset;

    // Draw left background
    if (slider_x > element->x) {
        ST7735_FillRectangle(element->x, element->y, slider_x - element->x, element->height, UI_COLOR_TREND_BG);
    }

    // Draw the slider
    ST7735_FillRectangle(slider_x, element->y, slider_w, element->height, UI_COLOR_TREND_SCROLL);

    // Right background
    uint16_t right_bg_x = slider_x + slider_w;
    uint16_t end_x      = element->x + element->width;

    if (end_x > right_bg_x) {
        ST7735_FillRectangle(right_bg_x, element->y, end_x - right_bg_x, element->height, UI_COLOR_TREND_BG);
    }
}

static void ui_proc_trend_scroll(const UIElement* element, UICommand command, int32_t encoder_step)
{
    static uint8_t ui_cache_trend_active_h_scale = UI_Trend_HScale_Auto;
    static uint8_t ui_cache_trend_scroll_offset  = 0;

    // Scroll trend
    if (command & UICommand_EncoderStep) {
        ui_trend_coerce_scroll_offset();

        TrendHScale scale = ui_trend_h_scales[ui_trend_active_h_scale];
        uint32_t max_offset = UI_TREND_BUFFER_SIZE - scale.samples_per_grid;

        // Modify offset
        ui_change_setting_u32(&ui_trend_scroll_offset, -encoder_step * scale.samples_per_bar, 0, max_offset, false);
    }

    // Draw scroll
    if ((command & UICommand_Init) ||
        (ui_trend_active_h_scale != ui_cache_trend_active_h_scale) ||
        (ui_trend_scroll_offset != ui_cache_trend_scroll_offset))
    {
        ui_cache_trend_active_h_scale = ui_trend_active_h_scale;
        ui_cache_trend_scroll_offset  = ui_trend_scroll_offset;

        ui_trend_draw_scroll(element);
    }

    ui_default_element_proc(element, command, encoder_step);
}


//------------------------------------------------------------------------------
// Device Status Procedures
//------------------------------------------------------------------------------
static void ui_proc_device_status_pll(const UIElement* element, UICommand command, int32_t encoder_step)
{
    static PllStatus ui_cache_pll_status = PllStatus_Ok;

    uint16_t line1_y = element->y + 1;
    uint16_t line2_y = line1_y + 12;

    // Draw static labels
    if (command & UICommand_Init) {
        ST7735_WriteStringNoWrap(element->x,          line1_y, 10, "PLL:", Font_7x10, UI_COLOR_MENU_LABEL, UI_COLOR_BG);
        ST7735_WriteStringNoWrap(element->x,          line2_y, 10, "1:",   Font_7x10, UI_COLOR_MENU_LABEL, UI_COLOR_BG);
        ST7735_WriteStringNoWrap(element->x + 10 * 7, line2_y, 10, "2:",   Font_7x10, UI_COLOR_MENU_LABEL, UI_COLOR_BG);
    }

    // Draw status
    if ((command & UICommand_Init) || pll_status != ui_cache_pll_status) {
        ui_cache_pll_status = pll_status;

        // Draw PLL A status
        bool        err_pll_a     = (ui_cache_pll_status & PllStatus_PllA_Error);
        uint16_t    err_pll_a_clr = err_pll_a ? UI_COLOR_ERROR : UI_COLOR_SUCCESS;
        const char* err_pll_a_msg = err_pll_a
            ? "NoLock"
            : "Locked";
        ST7735_WriteStringNoWrap(element->x + 3 * 7, line2_y, 10, err_pll_a_msg, Font_7x10, err_pll_a_clr, UI_COLOR_BG);

        // Draw PLL B status
        bool        err_pll_b     = (ui_cache_pll_status & PllStatus_PllB_Error);
        uint16_t    err_pll_b_clr = err_pll_b ? UI_COLOR_ERROR : UI_COLOR_SUCCESS;
        const char* err_pll_b_msg = err_pll_b
            ? "NoLock"
            : "Locked";
        ST7735_WriteStringNoWrap(element->x + 13 * 7, line2_y, 10, err_pll_b_msg, Font_7x10, err_pll_b_clr, UI_COLOR_BG);

        // Draw general PLL error status
        bool        err_general     = (ui_cache_pll_status & PllStatus_General_Error);
        uint16_t    err_general_clr = (err_general || err_pll_a || err_pll_b) ? UI_COLOR_ERROR : UI_COLOR_SUCCESS;
        const char* err_general_msg = err_general
            ? "General Error"
            : (err_pll_a || err_pll_b
                ? " Loss of Lock"
                : "    No Errors");
        ST7735_WriteStringNoWrap(element->x + 6 * 7, line1_y, 10, err_general_msg, Font_7x10, err_general_clr, UI_COLOR_BG);
    }

    ui_default_element_proc(element, command, encoder_step);
}

static void ui_proc_device_status_vusb_mon(const UIElement* element, UICommand command, int32_t encoder_step)
{
    static uint16_t ui_cache_adc_mon_vusb_mv = ADC_MON_VOLTAGE_NO_DATA;
    ui_proc_monitor_vusb_flex(element, command, encoder_step, &ui_cache_adc_mon_vusb_mv, 5);
}

static void ui_proc_device_status_vusb_status(const UIElement* element, UICommand command, int32_t encoder_step)
{
    static AdcMonStatus ui_cache_adc_mon_status = AdcMonStatus_Ok;

    if ((command & UICommand_Init) || adc_mon_status != ui_cache_adc_mon_status) {
        ui_cache_adc_mon_status = adc_mon_status;

        bool vusb_low  = (ui_cache_adc_mon_status & AdcMonStatus_Vusb_Low);
        bool vusb_high = (ui_cache_adc_mon_status & AdcMonStatus_Vusb_High);

        uint16_t color = (vusb_low || vusb_high) ? UI_COLOR_ERROR : UI_COLOR_SUCCESS;
        const char* msg = vusb_high
            ? "High"
            : (vusb_low
                ? " Low"
                : "  OK");

        ST7735_WriteStringNoWrap(element->x + 4 * 7, element->y + 1, element->height - 1, msg, Font_7x10, color, UI_COLOR_BG);
    }

    ui_default_element_proc(element, command, encoder_step);
}

static void ui_proc_device_status_vdd_mon(const UIElement* element, UICommand command, int32_t encoder_step)
{
    static uint16_t ui_cache_adc_mon_vdd_mv = ADC_MON_VOLTAGE_NO_DATA;
    ui_proc_monitor_vdd_flex(element, command, encoder_step, &ui_cache_adc_mon_vdd_mv, "Vdd:", 5);
}

static void ui_proc_device_status_vdd_status(const UIElement* element, UICommand command, int32_t encoder_step)
{
    static AdcMonStatus ui_cache_adc_mon_status = AdcMonStatus_Ok;

    if ((command & UICommand_Init) || adc_mon_status != ui_cache_adc_mon_status) {
        ui_cache_adc_mon_status = adc_mon_status;

        bool vdd_low  = (ui_cache_adc_mon_status & AdcMonStatus_Vdda_Low);
        bool vdd_high = (ui_cache_adc_mon_status & AdcMonStatus_Vdda_High);

        uint16_t color = (vdd_low || vdd_high) ? UI_COLOR_ERROR : UI_COLOR_SUCCESS;
        const char* msg = vdd_high
            ? "High"
            : (vdd_low
                ? " Low"
                : "  OK");

        ST7735_WriteStringNoWrap(element->x + 4 * 7, element->y + 1, element->height - 1, msg, Font_7x10, color, UI_COLOR_BG);
    }

    ui_default_element_proc(element, command, encoder_step);
}

static void ui_proc_device_status_temp_mon(const UIElement* element, UICommand command, int32_t encoder_step)
{
    static int16_t ui_cache_adc_mon_temp_deci_c = ADC_MON_TEMP_NO_DATA;
    ui_proc_monitor_temp_flex(element, command, encoder_step, &ui_cache_adc_mon_temp_deci_c, "Temp:", 5);
}

static void ui_proc_device_status_temp_status(const UIElement* element, UICommand command, int32_t encoder_step)
{
    static AdcMonStatus ui_cache_adc_mon_status = AdcMonStatus_Ok;

    if ((command & UICommand_Init) || adc_mon_status != ui_cache_adc_mon_status) {
        ui_cache_adc_mon_status = adc_mon_status;

        bool overheat  = (ui_cache_adc_mon_status & AdcMonStatus_Overheat);

        uint16_t color = overheat ? UI_COLOR_ERROR : UI_COLOR_SUCCESS;
        const char* msg = overheat
            ? "Overheat"
            : "      OK";

        ST7735_WriteStringNoWrap(element->x, element->y + 1, element->height - 1, msg, Font_7x10, color, UI_COLOR_BG);
    }

    ui_default_element_proc(element, command, encoder_step);
}

static void ui_proc_device_status_warmup(const UIElement* element, UICommand command, int32_t encoder_step)
{
    static bool ui_cache_warmup_done = false;

    bool warmup_done = frequency_adjustment_allowed();
    if ((command & UICommand_Init) || warmup_done != ui_cache_warmup_done) {
        ui_cache_warmup_done = warmup_done;
        ui_menu_draw_right_aligned(element, 4, warmup_done ? "" : "OCXO Warming Up...", UI_COLOR_HIGHLIGHTED_TEXT);
    }

    ui_default_element_proc(element, command, encoder_step);
}


//------------------------------------------------------------------------------
// Main Menu Procedures
//------------------------------------------------------------------------------
static void ui_proc_main_menu_label(const UIElement* element, UICommand command, int32_t encoder_step)
{
    ui_proc_menu_label(element, command, encoder_step, "Menu");
}

static void ui_proc_main_menu_to_page1(const UIElement* element, UICommand command, int32_t encoder_step)
{
    ui_proc_menu_page_left(element, command, encoder_step, &ui_main_menu_screen_page1);
}

static void ui_proc_main_menu_to_page2_right(const UIElement* element, UICommand command, int32_t encoder_step)
{
    ui_proc_menu_page_right(element, command, encoder_step, &ui_main_menu_screen_page2);
}

static void ui_proc_main_menu_to_page2_left(const UIElement* element, UICommand command, int32_t encoder_step)
{
    ui_proc_menu_page_left(element, command, encoder_step, &ui_main_menu_screen_page2);
}

static void ui_proc_main_menu_to_page3_right(const UIElement* element, UICommand command, int32_t encoder_step)
{
    ui_proc_menu_page_right(element, command, encoder_step, &ui_main_menu_screen_page3);
}

static void ui_proc_main_menu_to_page3_left(const UIElement* element, UICommand command, int32_t encoder_step)
{
    ui_proc_menu_page_left(element, command, encoder_step, &ui_main_menu_screen_page3);
}

static void ui_proc_main_menu_to_page4(const UIElement* element, UICommand command, int32_t encoder_step)
{
    ui_proc_menu_page_right(element, command, encoder_step, &ui_main_menu_screen_page4);
}

static void ui_proc_main_menu_brightness(const UIElement* element, UICommand command, int32_t encoder_step)
{
    static uint8_t ui_edit_brightness = 0;
    const uint8_t* brightness_to_draw = NULL;

    if (command & UICommand_Release) {
        // Apply changes
        if (ee_storage.brightness != ui_edit_brightness) {
            ee_storage.brightness = ui_edit_brightness;
            ee_is_changed = true;
        }
    }

    // Draw label
    ui_draw_static_label(element, command, "Brightness:", UI_COLOR_MENU_LABEL);

    if (command & UICommand_Init) {
        // Draw value
        if (!ui_is_captured(element)) {
            brightness_to_draw = &(ee_storage.brightness);
        } else {
            brightness_to_draw = &ui_edit_brightness;
        }
    }

    // Brightness adjustment
    {
        if (command & UICommand_Capture) {
            ui_edit_brightness = ee_storage.brightness;
        }

        if (command & UICommand_EncoderStep) {
            // Modify setting
            ui_change_setting_u8(&ui_edit_brightness, encoder_step * 5, 5, 100, false);

            // Set and draw the new value
            set_brightness(ui_edit_brightness);
            brightness_to_draw = &ui_edit_brightness;
        }
    }

    // Draw value
    if (brightness_to_draw) {
        char s[5] = { '\0' };
        snprintf(s, ARRAY_SIZE(s), "%3u%%", (unsigned int)*brightness_to_draw);
        ST7735_WriteStringNoWrap(element->x + 18 * 7, element->y + 1, element->height - 1, s, Font_7x10, UI_COLOR_TEXT, UI_COLOR_BG);
    }

    ui_default_element_proc(element, command, encoder_step);
}

static void ui_proc_main_menu_uptime(const UIElement* element, UICommand command, int32_t encoder_step)
{
    static uint32_t ui_cache_device_uptime = 0;
    ui_proc_menu_readonly_u32(element, command, encoder_step, "Uptime:", &ui_cache_device_uptime, device_uptime, 10, "%10" PRIu32 " s");
}

static void ui_proc_main_menu_eeprom_writes(const UIElement* element, UICommand command, int32_t encoder_step)
{
    static uint32_t ui_cache_total_writes = 0;
    ui_proc_menu_readonly_u32(element, command, encoder_step, "EEPROM Writes:", &ui_cache_total_writes, ee_storage.total_writes, 14, "%8" PRIu32);
}

static void ui_proc_main_menu_update_fw(const UIElement* element, UICommand command, int32_t encoder_step)
{
    ui_proc_menu_link(element, command, encoder_step, "> Update Firmware...", &ui_update_fw_screen);
}

static void ui_proc_main_menu_vusb(const UIElement* element, UICommand command, int32_t encoder_step)
{
    static uint16_t ui_cache_adc_mon_vusb_mv = ADC_MON_VOLTAGE_NO_DATA;
    ui_proc_monitor_vusb(element, command, encoder_step, &ui_cache_adc_mon_vusb_mv);
}

static void ui_proc_main_menu_vdd(const UIElement* element, UICommand command, int32_t encoder_step)
{
    static uint16_t ui_cache_adc_mon_vdda_mv = ADC_MON_VOLTAGE_NO_DATA;
    ui_proc_monitor_vdd(element, command, encoder_step, &ui_cache_adc_mon_vdda_mv);
}

static void ui_proc_main_menu_temp(const UIElement* element, UICommand command, int32_t encoder_step)
{
    static int16_t ui_cache_adc_mon_temp_deci_c = ADC_MON_TEMP_NO_DATA;
    ui_proc_monitor_temp(element, command, encoder_step, &ui_cache_adc_mon_temp_deci_c);
}

static void ui_proc_main_menu_calibrate(const UIElement* element, UICommand command, int32_t encoder_step)
{
    ui_proc_menu_link(element, command, encoder_step, "> Calibrate...", &ui_calibration_screen);
}

static void ui_proc_main_menu_lcd_adjust_vcom(const UIElement* element, UICommand command, int32_t encoder_step)
{
    ui_proc_menu_link(element, command, encoder_step, "> Adjust LCD VCOM...", &ui_lcd_adjust_vcom_screen);
}

static void ui_proc_main_menu_lcd_gamma_test(const UIElement* element, UICommand command, int32_t encoder_step)
{
    ui_proc_menu_link(element, command, encoder_step, "> LCD Gamma Test", &ui_lcd_gamma_test_screen);
}

static void ui_proc_main_menu_all_settings(const UIElement* element, UICommand command, int32_t encoder_step)
{
    // The 'All Settings' menu contains submenus. Since we save only one level of screen history,
    // the UI will return to the main screen instead of the main menu if you open an 'All Settings'
    // submenu and navigate back twice.
    // This is a known limitation.
    ui_proc_menu_link(element, command, encoder_step, "> All Settings...", &ui_all_settings_screen_page1);
}

static void ui_restore_defaults_handler(UI_MsgBoxButton result)
{
    if (result == UI_MsgBoxButton_Yes) {
        // Restore defaults
        load_settings(true, true);

        static const char* const msg[] = {
            "Settings restored.",
            "Save in main menu",
            "to keep changes.",
            NULL };
        ui_msgbox(msg, UI_MsgBoxType_Ok, UI_MsgBoxButton_Ok, NULL);
    }
}

static void ui_proc_main_menu_restore_defaults(const UIElement* element, UICommand command, int32_t encoder_step)
{
    // Draw label
    ui_draw_static_label(element, command, "> Restore Defaults", UI_COLOR_LINK);

    if (command & UICommand_Click) {
        static const char* const msg[] = {
            "Reset device",
            "settings to",
            "defaults?",
            NULL };
        ui_msgbox(msg, UI_MsgBoxType_YesNo, UI_MsgBoxButton_No, ui_restore_defaults_handler);
    }

    ui_default_element_proc(element, command, encoder_step);
}

static void ui_proc_main_menu_debug(const UIElement* element, UICommand command, int32_t encoder_step)
{
    ui_proc_menu_link(element, command, encoder_step, "> Debug...", &ui_debug_screen);
}

static void ui_proc_main_menu_model(const UIElement* element, UICommand command, int32_t encoder_step)
{
    ui_proc_menu_readonly_cstr(element, command, encoder_step, "Model:", BUILD_BOARD_MODEL);
}

static void ui_proc_main_menu_sn(const UIElement* element, UICommand command, int32_t encoder_step)
{
    // Draw label
    ui_draw_static_label(element, command, "S/N:", UI_COLOR_MENU_LABEL);

    if (command & UICommand_Init) {
        // Draw value
        uint32_t uid_w0 = *(volatile uint32_t*)UID_BASE;
        uint32_t uid_w1 = *(volatile uint32_t*)(UID_BASE + 4);
        char     s[17]  = { '\0' };
        snprintf(s, ARRAY_SIZE(s), "%08" PRIX32 "%08" PRIX32, uid_w0, uid_w1);
        ST7735_WriteStringNoWrap(element->x + 6 * 7, element->y + 1, element->height - 1, s, Font_7x10, UI_COLOR_MENU_LABEL, UI_COLOR_BG);
    }

    ui_default_element_proc(element, command, encoder_step);
}

static void ui_proc_main_menu_app_version(const UIElement* element, UICommand command, int32_t encoder_step)
{
    ui_proc_menu_readonly_cstr(element, command, encoder_step, "FW Version:", BUILD_FW_VERSION);
}

static void ui_proc_main_menu_bootloader_version(const UIElement* element, UICommand command, int32_t encoder_step)
{
    // Draw label
    ui_draw_static_label(element, command, "Bootloader:", UI_COLOR_MENU_LABEL);

    // Draw value
    if (command & UICommand_Init) {
        // Read bootloader version from section metadata
        const section_metadata_t* bootloader_metadata = get_flash_section_metadata(SECTION_TYPE_BOOTLOADER);

        char version[SECTION_VERSION_SIZE + 1] = { 0 };
        if (bootloader_metadata != NULL) {
            memcpy(version, bootloader_metadata->version, SECTION_VERSION_SIZE);
        }

        size_t len = strlen(version);
        if (len > UI_MENU_STR_LEN) {
            len = UI_MENU_STR_LEN;
        }

        ST7735_WriteStringNoWrap(element->x + (UI_MENU_STR_LEN - len) * 7, element->y + 1, element->height - 1, version, Font_7x10, UI_COLOR_MENU_LABEL, UI_COLOR_BG);
    }

    ui_default_element_proc(element, command, encoder_step);
}

static void ui_proc_main_menu_mcu_flash(const UIElement* element, UICommand command, int32_t encoder_step)
{
    ui_proc_menu_readonly_common(element, command, encoder_step, "MCU Flash:", 14, (command & UICommand_Init),
        (uint16_t*)FLASHSIZE_BASE, ui_format_u16, "%5" PRIu16 " KB");
}


//------------------------------------------------------------------------------
// Vusb Graph Procedures
//------------------------------------------------------------------------------
static void ui_proc_graph_vusb(const UIElement* element, UICommand command, int32_t encoder_step)
{
    int16_t value = (adc_mon_vusb_mv == ADC_MON_VOLTAGE_NO_DATA) ? UI_GRAPH_NO_DATA : (int16_t) adc_mon_vusb_mv;
    bool    is_good = (adc_mon_status & AdcMonStatus_Vusb_OutOfRange) == 0;

    ui_proc_graph(element, command, encoder_step, value, is_good, &ui_main_screen, &ui_graph_vusb_definition);
}


//------------------------------------------------------------------------------
// Vdd Graph Procedures
//------------------------------------------------------------------------------
static void ui_proc_graph_vdd(const UIElement* element, UICommand command, int32_t encoder_step)
{
    int16_t value = (adc_mon_vdda_mv == ADC_MON_VOLTAGE_NO_DATA) ? UI_GRAPH_NO_DATA : (int16_t) adc_mon_vdda_mv;
    bool    is_good = (adc_mon_status & AdcMonStatus_Vdda_OutOfRange) == 0;

    ui_proc_graph(element, command, encoder_step, value, is_good, &ui_main_screen, &ui_graph_vdd_definition);
}


//------------------------------------------------------------------------------
// MCU Temperature Graph Procedures
//------------------------------------------------------------------------------
static void ui_proc_graph_temp(const UIElement* element, UICommand command, int32_t encoder_step)
{
    int16_t value = (adc_mon_temp_deci_c == ADC_MON_TEMP_NO_DATA) ? UI_GRAPH_NO_DATA : adc_mon_temp_deci_c;
    bool    is_good = (adc_mon_status & AdcMonStatus_Overheat) == 0;

    ui_proc_graph(element, command, encoder_step, value, is_good, &ui_main_screen, &ui_graph_temp_definition);
}


//------------------------------------------------------------------------------
// Mean PPB Graph Procedures
//------------------------------------------------------------------------------
static void ui_proc_graph_mean_ppb(const UIElement* element, UICommand command, int32_t encoder_step)
{
    int32_t ppb_x100 = frequency_ppb_x100;
    int16_t value = (ppb_x100 == PPB_UNSET_VALUE)
        ? UI_GRAPH_NO_DATA
        : (int16_t)ui_limit_i32(ppb_x100, INT16_MIN, INT16_MAX);

    ui_proc_graph(element, command, encoder_step, value, true, &ui_main_screen, &ui_graph_mean_ppb_definition);
}


//------------------------------------------------------------------------------
// Instant PPB Graph Procedures
//------------------------------------------------------------------------------
static void ui_proc_graph_inst_ppb(const UIElement* element, UICommand command, int32_t encoder_step)
{
    int32_t inst_ppb_x100 = frequency_get_inst_ppb_x100();
    int16_t value = (inst_ppb_x100 == PPB_UNSET_VALUE)
        ? UI_GRAPH_NO_DATA
        : (int16_t)ui_limit_i32(inst_ppb_x100, INT16_MIN, INT16_MAX);

    ui_proc_graph(element, command, encoder_step, value, true, &ui_main_screen, &ui_graph_inst_ppb_definition);
}


//------------------------------------------------------------------------------
// MCU Frequency Graph Procedures
//------------------------------------------------------------------------------
static void ui_proc_graph_freq(const UIElement* element, UICommand command, int32_t encoder_step)
{
    int32_t freq_err = ppb_frequency_error;
    int16_t value = (freq_err == PPB_UNSET_VALUE)
        ? UI_GRAPH_NO_DATA
        : (int16_t)ui_limit_i32(freq_err, INT16_MIN, INT16_MAX);

    ui_proc_graph(element, command, encoder_step, value, true, &ui_main_screen, &ui_graph_freq_definition);
}


//------------------------------------------------------------------------------
// PPS Error Graph Procedures
//------------------------------------------------------------------------------
static void ui_proc_graph_pps_err(const UIElement* element, UICommand command, int32_t encoder_step)
{
    int16_t value = (int16_t)ui_limit_i32(ppb_millis, INT16_MIN, INT16_MAX);
    bool is_good = (value == 0);

    ui_proc_graph(element, command, encoder_step, value, is_good, &ui_main_screen, &ui_graph_pps_err_definition);
}


//------------------------------------------------------------------------------
// PWM Correction Graph Procedures
//------------------------------------------------------------------------------
static void ui_proc_graph_pwm_corr(const UIElement* element, UICommand command, int32_t encoder_step)
{
    int16_t value = frequency_adjustment_allowed()
        ? (int16_t)ui_limit_i32(ppb_correction, INT16_MIN, INT16_MAX)
        : UI_GRAPH_NO_DATA;

    ui_proc_graph(element, command, encoder_step, value, true, &ui_main_screen, &ui_graph_pwm_corr_definition);
}


//------------------------------------------------------------------------------
// ADC Monitor Calibration Procedures
//------------------------------------------------------------------------------
static void ui_proc_calibration_label(const UIElement* element, UICommand command, int32_t encoder_step)
{
    ui_proc_menu_label(element, command, encoder_step, "Calibration");
}

static void ui_change_calibration_vref(int8_t* value, int32_t step)
{
    ui_change_setting_i8(value, step, ADC_MON_CAL_VREFINT_ADJ_MIN, ADC_MON_CAL_VREFINT_ADJ_MAX, false);

    // Apply calibration immediately
    ee_storage.calibration.adc_adj_vrefint_mv = *value;
    ee_is_changed = true;}

static void ui_proc_calibration_vref(const UIElement* element, UICommand command, int32_t encoder_step)
{
    static int8_t ui_cache_calibration_vref = 0;
    static int8_t ui_edit_calibration_vref  = 0;
    ui_proc_menu_edit_i8(element, command, encoder_step, "Vref:",
        &ui_cache_calibration_vref, &ui_edit_calibration_vref, &(ee_storage.calibration.adc_adj_vrefint_mv), 5, "%4d",
        NULL, ui_change_calibration_vref);
}

static void ui_change_calibration_vusb(int8_t* value, int32_t step)
{
    ui_change_setting_i8(value, step, ADC_MON_CAL_VUSB_DIV_ADJ_MIN, ADC_MON_CAL_VUSB_DIV_ADJ_MAX, false);

    // Apply calibration immediately
    ee_storage.calibration.adc_adj_vusb_div_ratio = *value;
    ee_is_changed = true;
}

static void ui_proc_calibration_vusb(const UIElement* element, UICommand command, int32_t encoder_step)
{
    static int8_t ui_cache_calibration_vusb = 0;
    static int8_t ui_edit_calibration_vusb  = 0;
    ui_proc_menu_edit_i8(element, command, encoder_step, "Vusb:",
        &ui_cache_calibration_vusb, &ui_edit_calibration_vusb, &(ee_storage.calibration.adc_adj_vusb_div_ratio), 5, "%4d",
        NULL, ui_change_calibration_vusb);
}

static void ui_change_calibration_t_ofs(int8_t* value, int32_t step)
{
    ui_change_setting_i8(value, step, ADC_MON_CAL_TEMP_V25_ADJ_MIN, ADC_MON_CAL_TEMP_V25_ADJ_MAX, false);

    // Apply calibration immediately
    ee_storage.calibration.adc_adj_temp_v25_mv = *value;
    ee_is_changed = true;
}

static void ui_proc_calibration_t_ofs(const UIElement* element, UICommand command, int32_t encoder_step)
{
    static int8_t ui_cache_calibration_t_ofs = 0;
    static int8_t ui_edit_calibration_t_ofs  = 0;
    ui_proc_menu_edit_i8(element, command, encoder_step, "T OFS:",
        &ui_cache_calibration_t_ofs, &ui_edit_calibration_t_ofs, &(ee_storage.calibration.adc_adj_temp_v25_mv), 5, "%4d",
        NULL, ui_change_calibration_t_ofs);
}

static void ui_change_calibration_t_slp(int8_t* value, int32_t step)
{
    ui_change_setting_i8(value, step, ADC_MON_CAL_TEMP_SLOPE_ADJ_MIN, ADC_MON_CAL_TEMP_SLOPE_ADJ_MAX, false);

    // Apply calibration immediately
    ee_storage.calibration.adc_adj_temp_slope = *value;
    ee_is_changed = true;
}

static void ui_proc_calibration_t_slp(const UIElement* element, UICommand command, int32_t encoder_step)
{
    static int8_t ui_cache_calibration_t_slp = 0;
    static int8_t ui_edit_calibration_t_slp  = 0;
    ui_proc_menu_edit_i8(element, command, encoder_step, "T SLP:",
        &ui_cache_calibration_t_slp, &ui_edit_calibration_t_slp, &(ee_storage.calibration.adc_adj_temp_slope), 5, "%4d",
        NULL, ui_change_calibration_t_slp);
}

static void ui_proc_calibration_monitor(const UIElement* element, UICommand command, int32_t encoder_step)
{
    static const UIElement* ui_cache_active_element = NULL;
    static union {
        uint16_t vusb_mv;
        uint16_t vdda_mv;
        int16_t  temp_deci_c;
    } ui_cache_adc_mon = { 0 };

    // Get active screen
    const UIScreen*  screen = ui_get_active_screen();
    const UIElement* active_element = screen ? screen->focused_element : NULL;

    UICommand subproc_cmd = command;

    if ((command & UICommand_Init) || (active_element != ui_cache_active_element)) {
        ui_cache_active_element = active_element;
        subproc_cmd |= UICommand_Init;

        // Erase background
        ST7735_FillRectangle(element->x, element->y, element->width, element->height, UI_COLOR_BG);
    }

    // Run appropriate element proc
    if (active_element != NULL) {
        if (active_element->proc == ui_proc_calibration_vref) {
            ui_proc_monitor_vdd(element, subproc_cmd, encoder_step, &(ui_cache_adc_mon.vdda_mv));
            return;
        } else if (active_element->proc == ui_proc_calibration_vusb) {
            ui_proc_monitor_vusb(element, subproc_cmd, encoder_step, &(ui_cache_adc_mon.vusb_mv));
            return;
        } else if ((active_element->proc == ui_proc_calibration_t_ofs) || (active_element->proc == ui_proc_calibration_t_slp)) {
            ui_proc_monitor_temp(element, subproc_cmd, encoder_step, &(ui_cache_adc_mon.temp_deci_c));
            return;
        }
    }

    ui_default_element_proc(element, command, encoder_step);
}

static void ui_reset_calibration_handler(UI_MsgBoxButton result)
{
    if (result == UI_MsgBoxButton_Yes) {
        // Restore defaults
        load_calibration(true);

        static const char* const msg[] = {
            "Calibration reset.",
            "Save in main menu",
            "to keep changes.",
            NULL };
        ui_msgbox(msg, UI_MsgBoxType_Ok, UI_MsgBoxButton_Ok, NULL);
    }
}

static void ui_proc_calibration_restore_defaults(const UIElement* element, UICommand command, int32_t encoder_step)
{
    // Draw label
    ui_draw_static_label(element, command, "> Reset Calibration", UI_COLOR_LINK);

    if (command & UICommand_Click) {
        static const char* const msg[] = {
            "Reset ADC monitor",
            "calibration to",
            "defaults?",
            NULL };
        ui_msgbox(msg, UI_MsgBoxType_YesNo, UI_MsgBoxButton_No, ui_reset_calibration_handler);
    }

    ui_default_element_proc(element, command, encoder_step);
}


//------------------------------------------------------------------------------
// World Map
//------------------------------------------------------------------------------
#define UI_MAP_MARKER_BEAM_PX 3

static void ui_world_map_draw_marker(uint16_t base_x, uint16_t base_y, int16_t x, int16_t y, bool erase)
{
    if (x < 0) {
        x = 0;
    } else if (x >= image_world_map_width) {
        x = image_world_map_width - 1;
    }
    if (y < 0) {
        y = 0;
    } else if (y >= image_world_map_height) {
        y = image_world_map_height - 1;
    }

    int16_t start_y = (y >= UI_MAP_MARKER_BEAM_PX) ? y - UI_MAP_MARKER_BEAM_PX : 0;
    int16_t end_y   = (y < image_world_map_height - UI_MAP_MARKER_BEAM_PX) ? y + UI_MAP_MARKER_BEAM_PX : image_world_map_height - 1;

    int16_t start_x = (x >= UI_MAP_MARKER_BEAM_PX)                         ? x - UI_MAP_MARKER_BEAM_PX : 0;
    int16_t end_x   = (x < image_world_map_width - UI_MAP_MARKER_BEAM_PX)  ? x + UI_MAP_MARKER_BEAM_PX : image_world_map_width - 1;
    int16_t width   = end_x - start_x + 1;

    for (int16_t cy = start_y; cy <= end_y; ++cy) {
        if (cy == y) {
            if (erase) {
                // Erase the original image fragment
                size_t left_px_idx = (size_t)cy * image_world_map_width + start_x;
                ST7735_DrawImage(base_x + start_x, base_y + cy, width, 1, image_world_map_160x80 + left_px_idx);
            } else {
                // Draw the horizontal marker line
                ST7735_FillRectangle(base_x + start_x, base_y + cy, width, 1, UI_COLOR_MAP_MARKER);
            }
        } else {
            // Draw/erase one pixel of the vertical marker line
            int16_t color = erase ? __REV16(image_world_map_160x80[(size_t)cy * image_world_map_width + x]) : UI_COLOR_MAP_MARKER;
            ST7735_DrawPixel(base_x + x, base_y + cy, color);
        }
    }
}

#define DIV_4096(x) ((x + (1 << 11)) >> 12)

static void ui_proc_world_map(const UIElement* element, UICommand command, int32_t encoder_step)
{
    static int16_t ui_cache_pos_x = INT16_MAX;
    static int16_t ui_cache_pos_y = INT16_MAX;

    if (command & UICommand_Init) {
        ST7735_DrawImage(element->x, element->y, image_world_map_width, image_world_map_height, image_world_map_160x80);
    }

    int16_t pos_x = (gps_longitude_deg_x10M == PPB_EMPTY_DEG_X10M_COORD)
        ? INT16_MAX
        : (int16_t)(DIV_4096((uint32_t)((int64_t)gps_longitude_deg_x10M + 1800'000'000LL)) * image_world_map_width / DIV_4096(3600'000'000u));
    int16_t pos_y = (gps_latitude_deg_x10M == PPB_EMPTY_DEG_X10M_COORD)
        ? INT16_MAX
        : (int16_t)(DIV_4096((uint32_t)(900'000'000 - gps_latitude_deg_x10M)) * image_world_map_height / DIV_4096(1800'000'000u));

    if ((command & UICommand_Init) || (pos_x != ui_cache_pos_x) || (pos_y != ui_cache_pos_y)) {
        // Erase old mark
        if (ui_cache_pos_x != INT16_MAX && ui_cache_pos_y != INT16_MAX) {
            ui_world_map_draw_marker(element->x, element->y, ui_cache_pos_x, ui_cache_pos_y, true);
        }
        // Draw new mark
        if (pos_x != INT16_MAX && pos_y != INT16_MAX) {
            ui_world_map_draw_marker(element->x, element->y, pos_x, pos_y, false);
        }

        ui_cache_pos_x = pos_x;
        ui_cache_pos_y = pos_y;
    }

    if (command & UICommand_Click) {
        ui_return_to_previous_screen(&ui_main_screen);
    }

    ui_default_element_proc(element, command, encoder_step);
}


//------------------------------------------------------------------------------
// Update Firmware
//------------------------------------------------------------------------------
static void ui_proc_update_fw_label(const UIElement* element, UICommand command, int32_t encoder_step)
{
    if (command & UICommand_Init) {
        ST7735_WriteStringNoWrap(element->x, element->y, element->height, "GET FW:", Font_11x18, UI_COLOR_TEXT, UI_COLOR_BG);
    }

    ui_default_element_proc(element, command, encoder_step);
}

static void ui_proc_update_fw_boot(const UIElement* element, UICommand command, int32_t encoder_step)
{
    ui_draw_static_label(element, command, "> Boot Mode", UI_COLOR_LINK);

    if (command & UICommand_Click) {
        // Reset the MCU. Because the reset is near-instant, the bootloader will detect the user's prolonged button press upon startup.
        HAL_NVIC_SystemReset();
    }

    ui_default_element_proc(element, command, encoder_step);
}

static void ui_proc_update_fw_qr(const UIElement* element, UICommand command, int32_t encoder_step)
{
    if (command & UICommand_Init) {
        // Show the firmware update QR code
        volatile const barcode_t* qr = &(G_BOOT_DATA->app_update_url);

        ST7735_FillRectangle(element->x, element->y, element->width, element->height, qr->bg_color);

        uint16_t max_scale_x = element->width / qr->width;
        uint16_t max_scale_y = element->height / qr->height;
        uint16_t scale   = (max_scale_x < max_scale_y) ? max_scale_x : max_scale_y;

        if (scale > 0) {
            uint16_t x = element->x + (element->width - (qr->width * scale)) / 2;
            uint16_t y = element->y + (element->height - (qr->height * scale)) / 2;
            ST7735_DrawBarcode(x, y, qr->width, qr->height, scale, scale, qr->bar_color, qr->bg_color, qr->data);
        }
    }

    ui_default_element_proc(element, command, encoder_step);
}


//------------------------------------------------------------------------------
// LCD VCOM Adjustment
//------------------------------------------------------------------------------
static void ui_proc_lcd_adjust_vcom_pattern(const UIElement* element, UICommand command, int32_t encoder_step)
{
    if (command & UICommand_Init) {
        ui_draw_lcd_adjust_vcom_pattern(element);
    }

    ui_default_element_proc(element, command, encoder_step);
}

static void ui_proc_lcd_adjust_vcom_back(const UIElement* element, UICommand command, int32_t encoder_step)
{
    // Draw label
    ui_draw_static_label(element, command, "<", UI_COLOR_VCOM_LIGHT);

    if (command & UICommand_Click) {
        ui_return_to_previous_screen(&ui_main_screen);
    }

    ui_default_element_proc(element, command, encoder_step);
}

static void ui_proc_lcd_adjust_vcom_adjust(const UIElement* element, UICommand command, int32_t encoder_step)
{
    static uint16_t ui_edit_lcd_vcom = 0;
    const uint16_t* lcd_vcom_to_draw = NULL;

    if (command & UICommand_Release) {
        // Apply changes
        if (ee_storage.lcd_vcom != ui_edit_lcd_vcom) {
            ee_storage.lcd_vcom = ui_edit_lcd_vcom;
            ee_is_changed = true;
        }
    }

    if (command & UICommand_Init) {
        // Draw value
        if (!ui_is_captured(element)) {
            lcd_vcom_to_draw = &(ee_storage.lcd_vcom);
        } else {
            lcd_vcom_to_draw = &ui_edit_lcd_vcom;
        }
    }

    // Maximize brightness (100%) for VCOM adjustment; restore original level on exit
    {
        if (command & UICommand_Focus) {
            set_brightness(100);
        }
        if (command & UICommand_LostFocus) {
            set_brightness(ee_storage.brightness);
        }
    }

    // LCD VCOM adjustment
    {
        if (command & UICommand_Capture) {
            ui_edit_lcd_vcom = ee_storage.lcd_vcom;
        }

        if (command & UICommand_EncoderStep) {
            // Modify setting
            const volatile display_config_t* cfg = &(G_BOOT_DATA->display_config);
            ui_change_setting_u16(&ui_edit_lcd_vcom, encoder_step * cfg->vcom_adjust_step, cfg->vcom_min, cfg->vcom_max, false);

            // Set and draw the new value
            set_lcd_vcom(ui_edit_lcd_vcom);
            lcd_vcom_to_draw = &ui_edit_lcd_vcom;
        }
    }

    // Draw value
    if (lcd_vcom_to_draw) {
        const volatile display_config_t* cfg = &(G_BOOT_DATA->display_config);

        int32_t  vcom_mv     = (int32_t)cfg->vcom_offset_mv + ((int32_t)(*lcd_vcom_to_draw) * (int32_t)cfg->vcom_step_mv);
        char     sign        = vcom_mv > 0 ? ' ' : '-';
        uint32_t vcom_mv_abs = ABS_U32(vcom_mv);

        uint16_t color = (*lcd_vcom_to_draw == cfg->vcom_default) ? UI_COLOR_VCOM_DEFAULT_VAL : UI_COLOR_VCOM_LIGHT;

        char     s[8]  = { '\0' };
        snprintf(s, ARRAY_SIZE(s), "%c%" PRIu32 ".%03" PRIu32 "V", sign, vcom_mv_abs / 1000u, vcom_mv_abs % 1000u);
        ST7735_WriteStringNoWrap(element->x, element->y + 1, element->height - 1, s, Font_7x10, color, UI_COLOR_BG);
    }

    ui_default_element_proc(element, command, encoder_step);
}


//------------------------------------------------------------------------------
// LCD Gamma Test
//------------------------------------------------------------------------------
static void ui_proc_lcd_gamma_test_pattern(const UIElement* element, UICommand command, int32_t encoder_step)
{
    if (command & UICommand_Init) {
        ui_draw_lcd_gamma_test_pattern(element);
    }

    if (command & UICommand_Click) {
        ui_return_to_previous_screen(&ui_main_screen);
    }

    ui_default_element_proc(element, command, encoder_step);
}


//------------------------------------------------------------------------------
// GPS Menu Procedures
//------------------------------------------------------------------------------
static void ui_proc_gps_label(const UIElement* element, UICommand command, int32_t encoder_step)
{
    ui_proc_menu_label(element, command, encoder_step, "GPS");
}

static void ui_proc_gps_to_page1(const UIElement* element, UICommand command, int32_t encoder_step)
{
    ui_proc_menu_page_left(element, command, encoder_step, &ui_gps_screen_page1);
}

static void ui_proc_gps_to_page2_right(const UIElement* element, UICommand command, int32_t encoder_step)
{
    ui_proc_menu_page_right(element, command, encoder_step, &ui_gps_screen_page2);
}

static void ui_proc_gps_to_page2_left(const UIElement* element, UICommand command, int32_t encoder_step)
{
    ui_proc_menu_page_left(element, command, encoder_step, &ui_gps_screen_page2);
}

static void ui_proc_gps_to_page3(const UIElement* element, UICommand command, int32_t encoder_step)
{
    ui_proc_menu_page_right(element, command, encoder_step, &ui_gps_screen_page3);
}

static void ui_proc_gps_coordinate_dd(const UIElement* element, UICommand command, int32_t encoder_step, const char* label, int32_t *ui_cache, int32_t coord)
{
    // Draw label
    ui_draw_static_label(element, command, label, UI_COLOR_MENU_LABEL);

    // Draw value
    if ((command & UICommand_Init) || (coord != *ui_cache)) {
        *ui_cache = coord;
        ui_draw_coord_dd_right_aligned(element, coord);
    }

    ui_default_element_proc(element, command, encoder_step);
}

static void ui_proc_gps_coordinate_ddm(const UIElement* element, UICommand command, int32_t encoder_step,
    uint32_t* ui_cache_gga, const char* coord_str, char coord_ns_ew)
{
    // Draw the coordinate on every GGA frame to avoid expensive string comparisons
    uint32_t frames = gga_frames;
    if ((command & UICommand_Init) || (frames != *ui_cache_gga)) {
        *ui_cache_gga = frames;
        ui_draw_coord_ddm_right_aligned(element, coord_str, coord_ns_ew);
    }

    ui_default_element_proc(element, command, encoder_step);
}

static void ui_proc_gps_latitude_dd(const UIElement* element, UICommand command, int32_t encoder_step)
{
    static int32_t ui_cache_gps_latitude_deg_x10M = PPB_EMPTY_DEG_X10M_COORD;
    ui_proc_gps_coordinate_dd(element, command, encoder_step, "Latitude:", &ui_cache_gps_latitude_deg_x10M, gps_latitude_deg_x10M);
}

static void ui_proc_gps_latitude_ddm(const UIElement* element, UICommand command, int32_t encoder_step)
{
    static uint32_t ui_cache_gga_frames = 0;
    char ns = gps_latitude_deg_x10M > 0 ? 'N' : 'S';
    ui_proc_gps_coordinate_ddm(element, command, encoder_step, &ui_cache_gga_frames, gps_latitude_str, ns);
}

static void ui_proc_gps_longitude_dd(const UIElement* element, UICommand command, int32_t encoder_step)
{
    static int32_t ui_cache_gps_longitude_deg_x10M = PPB_EMPTY_DEG_X10M_COORD;
    ui_proc_gps_coordinate_dd(element, command, encoder_step, "Longitude:", &ui_cache_gps_longitude_deg_x10M, gps_longitude_deg_x10M);
}

static void ui_proc_gps_longitude_ddm(const UIElement* element, UICommand command, int32_t encoder_step)
{
    static uint32_t ui_cache_gga_frames = 0;
    char ew = gps_longitude_deg_x10M > 0 ? 'E' : 'W';
    ui_proc_gps_coordinate_ddm(element, command, encoder_step, &ui_cache_gga_frames, gps_longitude_str, ew);
}

static void ui_proc_gps_string_parameter(const UIElement* element, UICommand command, int32_t encoder_step,
    const char* label, uint32_t* ui_cache_gga, const char* value, size_t value_char_count)
{
    // Draw label
    ui_draw_static_label(element, command, label, UI_COLOR_MENU_LABEL);

    // Draw the value on every GGA frame to avoid expensive string comparisons
    uint32_t frames = gga_frames;
    if ((command & UICommand_Init) || (frames != *ui_cache_gga)) {
        *ui_cache_gga = frames;
        ui_menu_draw_right_aligned(element, UI_MENU_STR_LEN - value_char_count + 1, value, UI_COLOR_MENU_LABEL);
    }

    ui_default_element_proc(element, command, encoder_step);
}

static void ui_proc_gps_altitude(const UIElement* element, UICommand command, int32_t encoder_step)
{
    static uint32_t ui_cache_gga_frames = 0;
    ui_proc_gps_string_parameter(element, command, encoder_step, "Altitude:", &ui_cache_gga_frames, gps_msl_altitude_str, ARRAY_SIZE(gps_msl_altitude_str));
}

static void ui_proc_gps_locator(const UIElement* element, UICommand command, int32_t encoder_step)
{
    static uint32_t ui_cache_gga_frames = 0;
    ui_proc_gps_string_parameter(element, command, encoder_step, "Locator:", &ui_cache_gga_frames, gps_locator, ARRAY_SIZE(gps_locator));
}

static void ui_proc_gps_hdop(const UIElement* element, UICommand command, int32_t encoder_step)
{
    static uint32_t ui_cache_gga_frames = 0;
    ui_proc_gps_string_parameter(element, command, encoder_step, "HDOP:", &ui_cache_gga_frames, gps_hdop_str, ARRAY_SIZE(gps_hdop_str));
}

static void ui_proc_gps_geoid_sep(const UIElement* element, UICommand command, int32_t encoder_step)
{
    static uint32_t ui_cache_gga_frames = 0;
    ui_proc_gps_string_parameter(element, command, encoder_step, "Geoid Sep.:", &ui_cache_gga_frames, gps_geoid_separation_str, ARRAY_SIZE(gps_geoid_separation_str));
}

static void ui_proc_gps_map(const UIElement* element, UICommand command, int32_t encoder_step)
{
    ui_proc_menu_link(element, command, encoder_step, "> World Map", &ui_world_map_screen);
}

static void ui_apply_gps_module_model(uint8_t model)
{
    uint32_t max_baudrate = gps_get_module_max_baudrate(model);
    if (ee_storage.gps_baudrate > max_baudrate) {
        ee_storage.gps_baudrate = max_baudrate;
        gps_setbaudrate(ee_storage.gps_baudrate);
    }
}

static void ui_proc_gps_module(const UIElement* element, UICommand command, int32_t encoder_step)
{
    static uint8_t ui_edit_gps_model = 0;
    ui_proc_menu_edit_enum_u8(element, command, encoder_step, "Module:",
        &ui_edit_gps_model, &(ee_storage.gps_model), 14, GPS_MODEL_MAX,
        ui_apply_gps_module_model, gps_model_type_to_string);
}

static void ui_change_baudrate(uint32_t* baudrate, int32_t step)
{
    uint32_t b = *baudrate;

    if (step > 0)
    {
        if (b < 9600)        b = 9600;
        else if (b < 19200)  b = 19200;
        else if (b < 38400)  b = 38400;
        else if (b < 57600)  b = 57600;
        else if (b < 115200) b = 115200;
        else if (b < 230400) b = 230400;
        else if (b < 460800) b = 460800;
        else if (b < 921600) b = 921600;
    }
    else
    {
        if (b > 921600)      b = 921600;
        else if (b > 460800) b = 460800;
        else if (b > 230400) b = 230400;
        else if (b > 115200) b = 115200;
        else if (b > 57600)  b = 57600;
        else if (b > 38400)  b = 38400;
        else if (b > 19200)  b = 19200;
        else if (b > 9600)   b = 9600;
    }

    uint32_t max_baudrate = gps_get_module_max_baudrate(ee_storage.gps_model);
    if (b > max_baudrate) {
        b = max_baudrate;
    }

    *baudrate = b;
}

static void ui_proc_gps_baud_rate(const UIElement* element, UICommand command, int32_t encoder_step)
{
    static uint32_t ui_cache_gps_baudrate = 0;
    static uint32_t ui_edit_gps_baudrate = 0;
    ui_proc_menu_edit_u32(element, command, encoder_step, "Baud Rate:",
        &ui_cache_gps_baudrate, &ui_edit_gps_baudrate, &(ee_storage.gps_baudrate), 16, "%6" PRIu32,
        gps_setbaudrate, ui_change_baudrate);
}

static void ui_proc_gps_gga_frames(const UIElement* element, UICommand command, int32_t encoder_step)
{
    static uint32_t ui_cache_gga_frames = 0;
    ui_proc_menu_readonly_u32(element, command, encoder_step, "GGA Frames:", &ui_cache_gga_frames, gga_frames, 12, "%10" PRIu32);
}

static void ui_proc_gps_errors(const UIElement* element, UICommand command, int32_t encoder_step)
{
    static uint32_t ui_cache_gps_invalid_frames     = 0;
    static uint32_t ui_cache_gps_fifo_overflow_gps  = 0;
    static uint32_t ui_cache_gps_fifo_overflow_comm = 0;

    // Draw label
    ui_draw_static_label(element, command, "GPS Err/GPS OVF/PC OVF", UI_COLOR_MENU_LABEL);

    if (command & UICommand_Click)
    {
        static const char* const msg[] = {
            "Invalid GPS frames/",
            "GPS FIFO overflows/",
            "PC FIFO overflows",
            NULL };
        ui_msgbox(msg, UI_MsgBoxType_Ok, UI_MsgBoxButton_Ok, NULL);
    }

    // Draw values
    uint32_t invalid_frames = gps_invalid_frames;
    uint32_t overflow_gps   = gps_fifo_overflow_gps;
    uint32_t overflow_comm  = gps_fifo_overflow_comm;
    if ((command & UICommand_Init) ||
        (invalid_frames != ui_cache_gps_invalid_frames) ||
        (overflow_gps != ui_cache_gps_fifo_overflow_gps) ||
        (overflow_comm != ui_cache_gps_fifo_overflow_comm))
    {
        ui_cache_gps_invalid_frames = invalid_frames;
        ui_cache_gps_fifo_overflow_gps = overflow_gps;
        ui_cache_gps_fifo_overflow_comm = overflow_comm;

        char s[33] = { '\0' };
        snprintf(s, ARRAY_SIZE(s), "%" PRIu32 "/%" PRIu32 "/%" PRIu32, invalid_frames, overflow_gps, overflow_comm);
        ST7735_WriteStringNoWrap(element->x, element->y + 13, element->height - 1, s, Font_7x10, UI_COLOR_MENU_LABEL, UI_COLOR_BG);
    }

    ui_default_element_proc(element, command, encoder_step);
}


//------------------------------------------------------------------------------
// PPB Menu Procedures
//------------------------------------------------------------------------------
static void ui_proc_ppb_label(const UIElement* element, UICommand command, int32_t encoder_step)
{
    ui_proc_menu_label(element, command, encoder_step, "PPB");
}

static void ui_proc_ppb_to_page1(const UIElement* element, UICommand command, int32_t encoder_step)
{
    ui_proc_menu_page_left(element, command, encoder_step, &ui_ppb_screen_page1);
}

static void ui_proc_ppb_to_page2(const UIElement* element, UICommand command, int32_t encoder_step)
{
    ui_proc_menu_page_right(element, command, encoder_step, &ui_ppb_screen_page2);
}

static void ui_format_ppb_9char_i32(char* buf, size_t buf_char_count, const void* value, const char*)
{
    ui_format_ppb_9char(*(int32_t*)value, buf, buf_char_count);
}

static void ui_proc_ppb_mean(const UIElement* element, UICommand command, int32_t encoder_step)
{
    static int32_t ui_cache_frequency_ppb_x100 = PPB_UNSET_VALUE;

    if (command & UICommand_Click) {
        ui_show_screen_save_previous(&ui_graph_mean_ppb_screen);
    }

    ui_proc_menu_readonly_custom_i32(element, command, encoder_step, "Mean PPB:",
        &ui_cache_frequency_ppb_x100, frequency_ppb_x100, 13, ui_format_ppb_9char_i32, NULL);
}

static void ui_proc_ppb_inst(const UIElement* element, UICommand command, int32_t encoder_step)
{
    static int32_t ui_cache_frequency_inst_ppb_x100 = PPB_UNSET_VALUE;

    if (command & UICommand_Click) {
        ui_show_screen_save_previous(&ui_graph_inst_ppb_screen);
    }

    ui_proc_menu_readonly_custom_i32(element, command, encoder_step, "Inst. PPB:",
        &ui_cache_frequency_inst_ppb_x100, frequency_get_inst_ppb_x100(), 13, ui_format_ppb_9char_i32, NULL);
}

static void ui_format_mcu_freq_i32(char* buf, size_t buf_char_count, const void* value, const char* fmt)
{
    int32_t freq = *(int32_t*)value;
    if (freq != 0) {
        snprintf(buf, buf_char_count, "%11" PRIi32, freq);
    } else {
        strlcpy(buf, "        N/A", buf_char_count);
    }
}

static void ui_proc_ppb_freq(const UIElement* element, UICommand command, int32_t encoder_step)
{
    static int32_t ui_cache_ppb_frequency = 0;

    if (command & UICommand_Click) {
        ui_show_screen_save_previous(&ui_graph_freq_screen);
    }

    ui_proc_menu_readonly_custom_i32(element, command, encoder_step, "Core Freq.:",
        &ui_cache_ppb_frequency, ppb_frequency, 11, ui_format_mcu_freq_i32, NULL);
}

static void ui_proc_ppb_pps_err(const UIElement* element, UICommand command, int32_t encoder_step)
{
    static int32_t ui_cache_ppb_millis = 0;

    if (command & UICommand_Click) {
        ui_show_screen_save_previous(&ui_graph_pps_err_screen);
    }

    int32_t millis = ui_limit_i32(ppb_millis, -9999999, 9999999);
    ui_proc_menu_readonly_i32(element, command, encoder_step, "PPS Error:", &ui_cache_ppb_millis, millis, 11, "%8" PRIi32 " ms");
}

static void ui_proc_ppb_pwm_corr(const UIElement* element, UICommand command, int32_t encoder_step)
{
    static uint16_t ui_cache_pwm            = 0;
    static int32_t  ui_cache_ppb_correction = 0;
    static bool     ui_cache_warmup_done    = false;

    // Draw label
    ui_draw_static_label(element, command, "PWM/Corr.:", UI_COLOR_MENU_LABEL);

    // Draw value
    uint16_t pwm = TIM1->CCR2;
    int32_t  corr = ppb_correction;
    bool     warmup_done = frequency_adjustment_allowed();
    if ((command & UICommand_Init) || (pwm != ui_cache_pwm) || (corr != ui_cache_ppb_correction) || (warmup_done != ui_cache_warmup_done)) {
        ui_cache_pwm            = pwm;
        ui_cache_ppb_correction = corr;
        ui_cache_warmup_done    = warmup_done;

        char s[13] = { '\0' };
        if (warmup_done) {
            snprintf(s, ARRAY_SIZE(s), "%" PRIu16 "/%" PRIi32, pwm, ui_limit_i32(corr, -99999, 99999));
        } else {
            snprintf(s, ARRAY_SIZE(s), "%" PRIu16 "/WARMUP", pwm);
        }

        ui_menu_draw_right_aligned(element, 10, s, UI_COLOR_MENU_LABEL);
    }

    if (command & UICommand_Click) {
        ui_show_screen_save_previous(&ui_graph_pwm_corr_screen);
    }

    ui_default_element_proc(element, command, encoder_step);
}

static void ui_apply_ocxo_model(uint8_t model)
{
    // Set warm-up time for the selected OCXO
    ee_storage.warmup_time_seconds = get_default_warmup_time(model);
}

static void ui_proc_ppb_ocxo(const UIElement* element, UICommand command, int32_t encoder_step)
{
    static uint8_t ui_edit_ocxo_model = 0;
    ui_proc_menu_edit_enum_u8(element, command, encoder_step, "OCXO:",
        &ui_edit_ocxo_model, &(ee_storage.ocxo_model), 15, OCXO_MODEL_MAX,
        ui_apply_ocxo_model, ocxo_model_type_to_string);
}

static void ui_change_ppb_warmup_time(uint32_t* value, int32_t step)
{
    ui_change_setting_u32(value, step, 0, 1800, false);
}

static void ui_proc_ppb_warmup(const UIElement* element, UICommand command, int32_t encoder_step)
{
    static uint32_t ui_cache_warmup_time_seconds = 0;
    static uint32_t ui_edit_warmup_time_seconds = 0;
    ui_proc_menu_edit_u32(element, command, encoder_step, "Warm-Up Time:",
        &ui_cache_warmup_time_seconds, &ui_edit_warmup_time_seconds, &(ee_storage.warmup_time_seconds), 14, "%6" PRIu32 " s",
        NULL, ui_change_ppb_warmup_time);
}

static void ui_change_ppb_ppb_thr(uint32_t* value, int32_t step)
{
    ui_change_setting_u32(value, 5*step, 0, MAX_PPB_LOCK_THRESHOLD, false);
}

static void ui_format_ppb_thr_u32(char* buf, size_t buf_char_count, const void *p_value, const char*)
{
    uint32_t value = *(const uint32_t*)p_value;
    snprintf(buf, buf_char_count, "%3" PRIu32 ".%02" PRIu32, value / 100u, value % 100u);
}

static void ui_proc_ppb_ppb_thr(const UIElement* element, UICommand command, int32_t encoder_step)
{
    static uint32_t ui_edit_ppb_lock_threshold = 0;
    ui_proc_menu_edit_custom_u32(element, command, encoder_step,
        "PPB Lock Thr.:", NULL, &ui_edit_ppb_lock_threshold, &(ee_storage.ppb_lock_threshold), 16,
        NULL, ui_change_ppb_ppb_thr, ui_format_ppb_thr_u32, NULL);
}

static void ui_apply_ppb_alg(uint8_t algorithm)
{
    // Reset correction factor to default value when algorithm is changed
    ee_storage.correction_factor = get_default_correction_factor(algorithm);
}

static void ui_proc_ppb_alg(const UIElement* element, UICommand command, int32_t encoder_step)
{
    static uint8_t ui_edit_correction_algorithm = 0;
    ui_proc_menu_edit_enum_u8(element, command, encoder_step, "Algorithm:",
        &ui_edit_correction_algorithm, &(ee_storage.correction_algorithm), 15, CORRECTION_ALGO_MAX,
        ui_apply_ppb_alg, correction_algo_type_to_string);
}

static void ui_change_ppb_corr_fact(uint32_t* value, int32_t step)
{
    increment_correction_factor_value(value, ee_storage.correction_algorithm, step);
}

static void ui_proc_ppb_corr_fact(const UIElement* element, UICommand command, int32_t encoder_step)
{
    static uint32_t ui_cache_correction_factor = 0;
    static uint32_t ui_edit_correction_factor = 0;
    ui_proc_menu_edit_u32(element, command, encoder_step, "Corr. Factor:",
        &ui_cache_correction_factor, &ui_edit_correction_factor, &(ee_storage.correction_factor), 14, "%8" PRIu32,
        NULL, ui_change_ppb_corr_fact);
}


//------------------------------------------------------------------------------
// PPS Menu Procedures
//------------------------------------------------------------------------------
static void ui_proc_pps_label(const UIElement* element, UICommand command, int32_t encoder_step)
{
    ui_proc_menu_label(element, command, encoder_step, "PPS");
}

static void ui_proc_pps_to_page1(const UIElement* element, UICommand command, int32_t encoder_step)
{
    ui_proc_menu_page_left(element, command, encoder_step, &ui_pps_screen_page1);
}

static void ui_proc_pps_to_page2(const UIElement* element, UICommand command, int32_t encoder_step)
{
    ui_proc_menu_page_right(element, command, encoder_step, &ui_pps_screen_page2);
}

static void ui_proc_pps_shift_cyc(const UIElement* element, UICommand command, int32_t encoder_step)
{
    static int32_t ui_cache_pps_error = 0;
    ui_proc_menu_readonly_i32(element, command, encoder_step, "Shift:", &ui_cache_pps_error, pps_error, 7, "%11" PRIi32 " cyc");
}

static void ui_proc_pps_shift_ms(const UIElement* element, UICommand command, int32_t encoder_step)
{
    static int32_t ui_cache_pps_millis = 0;

    // Draw value
    int32_t err = pps_millis;
    if ((command & UICommand_Init) || (err != ui_cache_pps_millis)) {
        ui_cache_pps_millis = err;

        uint32_t err_abs = ABS_U32(err);
        char sign = err < 0 ? '-' : ' ';

        char s[16] = { '\0' };
        snprintf(s, ARRAY_SIZE(s), "%c%" PRIu32 ".%04" PRIu32 " ms", sign, err_abs / 10000u, err_abs % 10000u);
        ui_menu_draw_right_aligned(element, 7, s, UI_COLOR_MENU_LABEL);
    }

    ui_default_element_proc(element, command, encoder_step);
}

static void ui_proc_pps_sync_cnt(const UIElement* element, UICommand command, int32_t encoder_step)
{
    static uint32_t ui_cache_pps_sync_count = 0;
    ui_proc_menu_readonly_u32(element, command, encoder_step, "Sync. Count:", &ui_cache_pps_sync_count, pps_sync_count, 12, "%10" PRIu32);
}

static void ui_proc_pps_force_sync(const UIElement* element, UICommand command, int32_t encoder_step)
{
    static bool ui_cache_sync_pps_out = false;

    if ((command & UICommand_Init) || (sync_pps_out != ui_cache_sync_pps_out)) {
        ui_cache_sync_pps_out = sync_pps_out;

        // If 'sync_pps_out' is already true, display the inactive button
        uint16_t color_text = ui_cache_sync_pps_out ? UI_COLOR_INACTIVE_TEXT : UI_COLOR_TEXT;
        uint16_t color_bg   = ui_cache_sync_pps_out ? UI_COLOR_INACTIVE_BUTTON_BG : UI_COLOR_BUTTON_BG;

        ST7735_FillRectangle(element->x, element->y, element->width, element->height, color_bg);
        ST7735_WriteStringNoWrap(element->x + 9, element->y + 3, 10, "Force Sync.", Font_7x10, color_text, color_bg);
    }

    if (command & UICommand_Click) {
        sync_pps_out = true;
    }

    ui_default_element_proc(element, command, encoder_step);
}

static void ui_proc_pps_sync_on_ppb_lock(const UIElement* element, UICommand command, int32_t encoder_step)
{
    ui_proc_checkbox(element, command, encoder_step, "Sync. on PPB Lock:", &(ee_storage.pps_sync_on_ppb_lock), true);
}

static void ui_proc_pps_auto_sync(const UIElement* element, UICommand command, int32_t encoder_step)
{
    ui_proc_checkbox(element, command, encoder_step, "Auto Sync.:", &(ee_storage.pps_auto_sync), true);
}

static void ui_proc_menu_auto_sync_param_edit(const UIElement* element, UICommand command, int32_t encoder_step,
    const char* label, uint8_t* ui_cache_auto_sync, uint32_t* ui_edit, volatile uint32_t *ee_setting, uint32_t max_value, uint16_t value_offset, const char* fmt)
{
    volatile const uint32_t *value_to_draw = NULL;
    bool is_captured = ui_is_captured(element);

    if (command & UICommand_Release) {
        // Apply changes
        if (*ee_setting != *ui_edit) {
            *ee_setting = *ui_edit;
            ee_is_changed = true;
        }
    }

    if (command & UICommand_Init) {
        // Draw label
        ST7735_WriteStringNoWrap(element->x + 2 * 7, element->y + 1, element->height - 1, label, Font_7x10, UI_COLOR_MENU_LABEL, UI_COLOR_BG);

        // Draw value
        if (!is_captured) {
            value_to_draw = ee_setting;
        } else {
            value_to_draw = ui_edit;
        }
    } else if (!is_captured && (ee_storage.pps_auto_sync != *ui_cache_auto_sync)) {
        value_to_draw = ee_setting;
    }

    // Value edit
    {
        if (command & UICommand_Capture) {
            *ui_edit = *ee_setting;
        }

        if ((command & UICommand_EncoderStep) && ee_storage.pps_auto_sync) {
            // Modify setting
            ui_change_setting_u32(ui_edit, ui_get_adaptive_step(*ui_edit, encoder_step), 0, max_value, false);

            // Draw new value
            value_to_draw = ui_edit;
        }
    }

    // Draw value
    if (value_to_draw) {
        *ui_cache_auto_sync = ee_storage.pps_auto_sync;

        uint16_t text_color = (*ui_cache_auto_sync) ? UI_COLOR_TEXT : UI_COLOR_INACTIVE_TEXT;
        char s[16] = { '\0' };
        snprintf(s, ARRAY_SIZE(s), fmt, *value_to_draw);
        ST7735_WriteStringNoWrap(element->x + value_offset * 7, element->y + 1, element->height - 1, s, Font_7x10, text_color, UI_COLOR_BG);
    }

    ui_default_element_proc(element, command, encoder_step);
}

static void ui_proc_pps_sync_delay(const UIElement* element, UICommand command, int32_t encoder_step)
{
    static uint32_t ui_edit_pps_sync_delay = 0;
    static uint8_t  ui_cache_pps_auto_sync = 0;
    ui_proc_menu_auto_sync_param_edit(element, command, encoder_step, "Delay:",
        &ui_cache_pps_auto_sync, &ui_edit_pps_sync_delay, &(ee_storage.pps_sync_delay), 950000, 14, "%6" PRIu32 " s");
}

static void ui_proc_pps_sync_threshold(const UIElement* element, UICommand command, int32_t encoder_step)
{
    static uint32_t ui_edit_pps_sync_threshold = 0;
    static uint8_t  ui_cache_pps_auto_sync     = 0;
    ui_proc_menu_auto_sync_param_edit(element, command, encoder_step, "Thr.:",
        &ui_cache_pps_auto_sync, &ui_edit_pps_sync_threshold, &(ee_storage.pps_sync_threshold), 950000000, 9, "%9" PRIu32 " cyc");
}


//------------------------------------------------------------------------------
// All Settings Menu Procedures
//------------------------------------------------------------------------------
static void ui_proc_all_settings_label(const UIElement* element, UICommand command, int32_t encoder_step)
{
    ui_proc_menu_label(element, command, encoder_step, "Settings");
}

static void ui_proc_all_settings_to_page1(const UIElement* element, UICommand command, int32_t encoder_step)
{
    ui_proc_menu_page_left(element, command, encoder_step, &ui_all_settings_screen_page1);
}

static void ui_proc_all_settings_to_page2_right(const UIElement* element, UICommand command, int32_t encoder_step)
{
    ui_proc_menu_page_right(element, command, encoder_step, &ui_all_settings_screen_page2);
}

static void ui_proc_all_settings_to_page2_left(const UIElement* element, UICommand command, int32_t encoder_step)
{
    ui_proc_menu_page_left(element, command, encoder_step, &ui_all_settings_screen_page2);
}

static void ui_proc_all_settings_to_page3_right(const UIElement* element, UICommand command, int32_t encoder_step)
{
    ui_proc_menu_page_right(element, command, encoder_step, &ui_all_settings_screen_page3);
}

static void ui_proc_all_settings_to_page3_left(const UIElement* element, UICommand command, int32_t encoder_step)
{
    ui_proc_menu_page_left(element, command, encoder_step, &ui_all_settings_screen_page3);
}

static void ui_proc_all_settings_to_page4_right(const UIElement* element, UICommand command, int32_t encoder_step)
{
    ui_proc_menu_page_right(element, command, encoder_step, &ui_all_settings_screen_page4);
}

static void ui_proc_all_settings_to_page4_left(const UIElement* element, UICommand command, int32_t encoder_step)
{
    ui_proc_menu_page_left(element, command, encoder_step, &ui_all_settings_screen_page4);
}

static void ui_proc_all_settings_to_page5(const UIElement* element, UICommand command, int32_t encoder_step)
{
    ui_proc_menu_page_right(element, command, encoder_step, &ui_all_settings_screen_page5);
}


//------------------------------------------------------------------------------
// Debug Screen Procedures
//------------------------------------------------------------------------------
static void ui_proc_debug_label(const UIElement* element, UICommand command, int32_t encoder_step)
{
    ui_proc_menu_label(element, command, encoder_step, "Debug");
}

static void ui_proc_debug_perf_timer(const UIElement* element, UICommand command, int32_t encoder_step)
{
    ui_proc_checkbox(element, command, encoder_step, "Performance Timer", &ui_show_performance_timer, false);
}

static void ui_proc_debug_manual_pwm(const UIElement* element, UICommand command, int32_t encoder_step)
{
    ui_proc_checkbox(element, command, encoder_step, "Manual PWM Control", &suppress_adjustment, false);
}

static void ui_proc_debug_pwm_edt(const UIElement* element, UICommand command, int32_t encoder_step, const char* label, uint16_t edit_step)
{
    if (command & UICommand_Init) {
        // Draw +/- sign
        ST7735_DrawImage(element->x, element->y, 7, 10, icon_symbol_plus_minus_7x10);
        // Draw label
        ST7735_WriteStringNoWrap(element->x + 7, element->y + 1, element->height - 1, label, Font_7x10, UI_COLOR_TEXT, UI_COLOR_BG);
    }

    // Adjust PWM
    if (command & UICommand_EncoderStep) {
        uint16_t pwm = TIM1->CCR2;

        if (encoder_step < 0) {
            // Add step
            pwm = (pwm < edit_step) ? 0 : pwm - edit_step;
        } else {
            // Substract step
            pwm = (pwm > (UINT16_MAX - edit_step)) ? UINT16_MAX : pwm + edit_step;
        }

        // Update PWM
        TIM1->CCR2 = pwm;
    }

    ui_default_element_proc(element, command, encoder_step);
}

static void ui_proc_debug_pwm_edt_1(const UIElement* element, UICommand command, int32_t encoder_step)
{
    ui_proc_debug_pwm_edt(element, command, encoder_step, "1", 1);
}

static void ui_proc_debug_pwm_edt_50(const UIElement* element, UICommand command, int32_t encoder_step)
{
    ui_proc_debug_pwm_edt(element, command, encoder_step, "50", 50);
}

static void ui_proc_debug_pwm_edt_1000(const UIElement* element, UICommand command, int32_t encoder_step)
{
    ui_proc_debug_pwm_edt(element, command, encoder_step, "1000", 1000);
}
