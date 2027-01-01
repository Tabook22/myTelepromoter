// @vitest-environment jsdom
import {test,expect,vi} from 'vitest'
import {render,fireEvent,screen} from '@testing-library/react'
import {Toggle,Button} from './shared'
test('accessible keyboard controls expose state',()=>{
 const change=vi.fn()
 render(<><Toggle label="Follow speaker" value={false} onChange={change}/><Button disabled onClick={change}>Start</Button></>)
 fireEvent.click(screen.getByText('Start'));expect(change).not.toHaveBeenCalled()
 fireEvent.click(screen.getByLabelText('Follow speaker'));expect(change).toHaveBeenCalledWith(true)
})
