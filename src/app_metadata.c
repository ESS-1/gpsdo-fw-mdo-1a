#include "section_metadata_defs.h"

__attribute__((section(".app_metadata"), used)) const section_metadata_t g_app_metadata = {
    .hardware_id = BUILD_BOARD_HWID,
    .version = BUILD_FW_VERSION,
};
