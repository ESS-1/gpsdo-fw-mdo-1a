#ifndef _FLASH_SECTIONS_71047C735086_H_
#define _FLASH_SECTIONS_71047C735086_H_

#include "boot_data_defs.h"
#include "section_metadata_defs.h"

const section_ref_t* get_flash_section(section_type_t type);
const section_metadata_t* get_flash_section_metadata(section_type_t type);

#endif
