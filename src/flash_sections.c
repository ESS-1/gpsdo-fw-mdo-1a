#include "flash_sections.h"

#include "main.h"

#include <stddef.h>
#include <stdint.h>

const section_ref_t* get_flash_section(section_type_t type)
{
    const section_ref_t* sections = G_BOOT_DATA->sections;
    uint32_t section_count = G_BOOT_DATA->section_count;

    if (sections == NULL) {
        return NULL;
    }

    for (uint32_t i = 0; i < section_count; ++i) {
        if (sections[i].type == type) {
            return &sections[i];
        }
    }

    return NULL;
}

const section_metadata_t* get_flash_section_metadata(section_type_t type)
{
    const section_ref_t* section = get_flash_section(type);

    if (section == NULL || (section->flags & SECTION_FLAGS_METADATA) == 0 || section->size < SECTION_METADATA_SIZE) {
        return NULL;
    }

    uintptr_t metadata_addr = (uintptr_t)section->base_addr + section->size - SECTION_METADATA_SIZE;
    return (const section_metadata_t*)metadata_addr;
}
